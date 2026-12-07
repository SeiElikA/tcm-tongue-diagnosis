import { db } from './db'
import { EMPTY_DIAGNOSIS, type Diagnosis, type Gender, type Patient, type Photo, type Visit } from './types'
import { uid } from '../lib/crypto'
import { nowTime, todayKey } from '../lib/dates'
import type { ProcessedImage } from '../lib/image'

/** 病歷號：6 碼、依帳號遞增 */
const CHART_START = 100001

const chartSeqKey = (accountId: string) => `seq:chart:${accountId}`

async function readSeq(key: string, start: number): Promise<number> {
  const row = await db.meta.get(key)
  return typeof row?.value === 'number' ? row.value : start - 1
}

/** 必須在包含 db.meta 的讀寫交易中呼叫 */
async function takeSeq(key: string, start: number): Promise<number> {
  const next = (await readSeq(key, start)) + 1
  await db.meta.put({ key, value: next })
  return next
}

/** 讓匯入的資料不會和之後新增的編號撞號 */
export async function bumpChartSeq(accountId: string, atLeast: number): Promise<void> {
  const key = chartSeqKey(accountId)
  const current = await readSeq(key, CHART_START)
  if (atLeast > current) await db.meta.put({ key, value: atLeast })
}

export async function peekNextChartNo(accountId: string): Promise<string> {
  return String((await readSeq(chartSeqKey(accountId), CHART_START)) + 1)
}

export interface PatientInput {
  name: string
  gender: Gender
  birthDate: string
  phone: string
}

/** 新增患者：建立病歷並配發病歷號 */
export async function createPatient(accountId: string, patient: PatientInput): Promise<Patient> {
  return db.transaction('rw', db.patients, db.meta, async () => {
    const now = Date.now()
    const record: Patient = {
      id: uid(),
      accountId,
      chartNo: String(await takeSeq(chartSeqKey(accountId), CHART_START)),
      name: patient.name.trim(),
      gender: patient.gender,
      birthDate: patient.birthDate,
      phone: patient.phone.trim(),
      createdAt: now,
      updatedAt: now,
    }
    await db.patients.add(record)
    return record
  })
}

export async function updatePatient(patientId: string, changes: Partial<PatientInput>): Promise<void> {
  await db.patients.update(patientId, { ...changes, updatedAt: Date.now() })
}

/**
 * 從患者病歷開始拍攝：一位患者一天一筆看診。
 * 今天有還沒儲存的就接著用，否則沿用今天已完成的那筆（加拍／修改），都沒有才新增。
 */
export async function findOrCreateTodayVisit(accountId: string, patientId: string): Promise<Visit> {
  return db.transaction('rw', db.visits, async () => {
    const today = todayKey()
    const sameDay = await db.visits.where('[patientId+date]').equals([patientId, today]).toArray()
    const existing = sameDay.find((v) => v.status !== 'done') ?? sameDay[0]
    if (existing) return existing
    const now = Date.now()
    const visit: Visit = {
      id: uid(),
      accountId,
      patientId,
      date: today,
      time: nowTime(),
      status: 'waiting',
      photoId: null,
      diagnosis: { ...EMPTY_DIAGNOSIS },
      createdAt: now,
      updatedAt: now,
      completedAt: null,
    }
    await db.visits.add(visit)
    return visit
  })
}

/** 這次看診加一張舌相；第一張自動成為代表照片 */
export async function addVisitPhoto(visitId: string, processed: ProcessedImage): Promise<Photo> {
  return db.transaction('rw', db.visits, db.photos, async () => {
    const visit = await db.visits.get(visitId)
    if (!visit) throw new Error('找不到這筆看診')
    const photo: Photo = {
      id: uid(),
      accountId: visit.accountId,
      patientId: visit.patientId,
      visitId,
      ...processed,
      createdAt: Date.now(),
    }
    await db.photos.add(photo)
    await db.visits.update(visitId, {
      photoId: visit.photoId ?? photo.id,
      status: visit.status === 'done' ? 'done' : 'in_progress',
      updatedAt: Date.now(),
    })
    return photo
  })
}

/** 指定這次看診的代表舌相照片 */
export async function setRepresentativePhoto(visitId: string, photoId: string): Promise<void> {
  await db.transaction('rw', db.visits, db.photos, async () => {
    const photo = await db.photos.get(photoId)
    if (!photo || photo.visitId !== visitId) throw new Error('找不到這張照片')
    await db.visits.update(visitId, { photoId, updatedAt: Date.now() })
  })
}

export class LastPhotoError extends Error {
  constructor() {
    super('看診紀錄至少要保留一張舌相')
  }
}

/** 刪除一張舌相；刪到代表照片時改由最新的一張遞補。已儲存的紀錄至少保留一張 */
export async function deleteVisitPhoto(visitId: string, photoId: string): Promise<void> {
  await db.transaction('rw', db.visits, db.photos, async () => {
    const visit = await db.visits.get(visitId)
    if (!visit) throw new Error('找不到這筆看診')
    const photos = await db.photos.where('visitId').equals(visitId).toArray()
    const remaining = photos.filter((p) => p.id !== photoId).sort((a, b) => b.createdAt - a.createdAt)
    if (visit.status === 'done' && remaining.length === 0) throw new LastPhotoError()
    await db.photos.delete(photoId)
    if (visit.photoId === photoId || remaining.length === 0) {
      await db.visits.update(visitId, {
        photoId: remaining[0]?.id ?? null,
        status: visit.status === 'done' ? 'done' : remaining.length ? 'in_progress' : 'waiting',
        updatedAt: Date.now(),
      })
    }
  })
}

/** 填寫中的草稿（只用在尚未完成的看診） */
export async function saveDiagnosisDraft(visitId: string, diagnosis: Diagnosis): Promise<void> {
  await db.visits.where('id').equals(visitId).modify((v) => {
    if (v.status === 'done') return
    v.diagnosis = diagnosis
    v.updatedAt = Date.now()
  })
}

export async function completeVisit(visitId: string, diagnosis: Diagnosis): Promise<void> {
  const now = Date.now()
  await db.visits.where('id').equals(visitId).modify((v) => {
    v.diagnosis = diagnosis
    v.status = 'done'
    v.completedAt = v.completedAt ?? now
    v.updatedAt = now
  })
}
