import { Zip, ZipDeflate, ZipPassThrough, strFromU8, strToU8, unzip } from 'fflate'
import { db } from '../db/db'
import { bumpChartSeq } from '../db/repo'
import type { Account, Patient, Photo, Visit } from '../db/types'
import { todayKey } from './dates'

const APP_ID = 'tcm-tongue-diagnosis'
const FORMAT = 1

export interface BackupCounts {
  patients: number
  visits: number
  photos: number
}

interface PhotoEntry extends Omit<Photo, 'image' | 'thumb'> {
  image: string
  thumb: string
}

interface BackupData {
  patients: Patient[]
  visits: Visit[]
  photos: PhotoEntry[]
}

export class BackupError extends Error {}

export const lastBackupKey = (accountId: string) => `lastBackup:${accountId}`

/** 逐檔寫入 zip，照片不壓縮（JPEG 已經壓過），避免一次佔用大量記憶體 */
function createZipWriter() {
  const chunks: Uint8Array[] = []
  let settle!: { resolve: (b: Blob) => void; reject: (e: Error) => void }
  const done = new Promise<Blob>((resolve, reject) => (settle = { resolve, reject }))
  const zip = new Zip((err, chunk, final) => {
    if (err) return settle.reject(err)
    chunks.push(chunk)
    if (final) settle.resolve(new Blob(chunks as BlobPart[], { type: 'application/zip' }))
  })
  return {
    add(path: string, data: Uint8Array, compress: boolean) {
      const entry = compress ? new ZipDeflate(path, { level: 6 }) : new ZipPassThrough(path)
      zip.add(entry)
      entry.push(data, true)
    },
    finish() {
      zip.end()
      return done
    },
  }
}

export async function exportBackup(account: Account): Promise<{ blob: Blob; filename: string; counts: BackupCounts }> {
  const [patients, visits, photos] = await Promise.all([
    db.patients.where('accountId').equals(account.id).toArray(),
    db.visits.where('accountId').equals(account.id).toArray(),
    db.photos.where('accountId').equals(account.id).toArray(),
  ])
  const writer = createZipWriter()
  const photoEntries: PhotoEntry[] = []
  for (const photo of photos) {
    const { image, thumb, ...rest } = photo
    const imagePath = `photos/${photo.id}.jpg`
    const thumbPath = `thumbs/${photo.id}.jpg`
    writer.add(imagePath, new Uint8Array(await image.arrayBuffer()), false)
    writer.add(thumbPath, new Uint8Array(await thumb.arrayBuffer()), false)
    photoEntries.push({ ...rest, image: imagePath, thumb: thumbPath })
  }
  const counts: BackupCounts = { patients: patients.length, visits: visits.length, photos: photos.length }
  const manifest = {
    app: APP_ID,
    format: FORMAT,
    exportedAt: new Date().toISOString(),
    doctor: account.name,
    counts,
  }
  writer.add('manifest.json', strToU8(JSON.stringify(manifest, null, 2)), true)
  writer.add('data.json', strToU8(JSON.stringify({ patients, visits, photos: photoEntries } satisfies BackupData)), true)
  const blob = await writer.finish()
  await db.meta.put({ key: lastBackupKey(account.id), value: Date.now() })
  return { blob, filename: `舌診備份_${todayKey()}.zip`, counts }
}

function unzipAsync(data: Uint8Array): Promise<Record<string, Uint8Array>> {
  return new Promise((resolve, reject) => unzip(data, (err, files) => (err ? reject(err) : resolve(files))))
}

function readJson(files: Record<string, Uint8Array>, name: string): unknown {
  const raw = files[name]
  if (!raw) return null
  try {
    return JSON.parse(strFromU8(raw))
  } catch {
    return null
  }
}

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null
const hasStrings = (v: Record<string, unknown>, keys: string[]) => keys.every((k) => typeof v[k] === 'string')

function parseData(raw: unknown): BackupData {
  if (!isObj(raw) || !Array.isArray(raw.patients) || !Array.isArray(raw.visits) || !Array.isArray(raw.photos)) {
    throw new BackupError('備份檔內容不完整')
  }
  const patients = raw.patients.filter(
    (p): p is Patient => isObj(p) && hasStrings(p, ['id', 'chartNo', 'name', 'gender', 'birthDate']),
  )
  const visits = raw.visits.filter(
    (v): v is Visit => isObj(v) && hasStrings(v, ['id', 'patientId', 'date', 'status']) && isObj(v.diagnosis),
  )
  const photos = raw.photos.filter(
    (p): p is PhotoEntry => isObj(p) && hasStrings(p, ['id', 'patientId', 'visitId', 'image', 'thumb']),
  )
  return { patients, visits, photos }
}

/** 合併匯入：相同 ID 的資料會被覆蓋，掛號 ID 撞號時自動改編 */
export async function importBackup(account: Account, file: Blob): Promise<BackupCounts> {
  let files: Record<string, Uint8Array>
  try {
    files = await unzipAsync(new Uint8Array(await file.arrayBuffer()))
  } catch {
    throw new BackupError('無法讀取備份檔，請確認檔案是 .zip 格式')
  }
  const manifest = readJson(files, 'manifest.json')
  if (!isObj(manifest) || manifest.app !== APP_ID) throw new BackupError('這不是舌診系統的備份檔')
  if (typeof manifest.format !== 'number' || manifest.format > FORMAT) {
    throw new BackupError('備份檔版本較新，請先更新系統')
  }
  const data = parseData(readJson(files, 'data.json'))
  const accountId = account.id

  await db.transaction('rw', db.patients, db.visits, db.photos, db.meta, async () => {
    const existingPatients = await db.patients.where('accountId').equals(accountId).toArray()
    const chartOwner = new Map(existingPatients.map((p) => [p.chartNo, p.id]))
    let maxChart = Math.max(0, ...existingPatients.map((p) => Number(p.chartNo) || 0), ...data.patients.map((p) => Number(p.chartNo) || 0))

    const patients = data.patients.map((p) => {
      const owner = chartOwner.get(p.chartNo)
      const chartNo = owner && owner !== p.id ? String(++maxChart) : p.chartNo
      chartOwner.set(chartNo, p.id)
      return { ...p, accountId, chartNo }
    })
    const visits = data.visits.map((v) => ({ ...v, accountId }))
    const photos: Photo[] = []
    for (const p of data.photos) {
      const image = files[p.image]
      const thumb = files[p.thumb]
      if (!image || !thumb) continue
      photos.push({
        ...p,
        accountId,
        image: new Blob([image as BlobPart], { type: 'image/jpeg' }),
        thumb: new Blob([thumb as BlobPart], { type: 'image/jpeg' }),
      })
    }
    await db.patients.bulkPut(patients)
    await db.visits.bulkPut(visits)
    await db.photos.bulkPut(photos)
    await bumpChartSeq(accountId, maxChart)
  })

  return { patients: data.patients.length, visits: data.visits.length, photos: data.photos.length }
}

export function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 30_000)
}
