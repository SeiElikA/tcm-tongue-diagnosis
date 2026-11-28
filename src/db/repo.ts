import { db } from './db'
import { EMPTY_DIAGNOSIS, type Diagnosis, type Gender, type Patient, type Photo, type Visit } from './types'
import { uid } from '../lib/crypto'
import { nowTime, todayKey } from '../lib/dates'
import type { ProcessedImage } from '../lib/image'

/** 掛號 ID：6 碼、依帳號遞增 */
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

export class DuplicateVisitError extends Error {
  constructor(public visit: Visit) {
    super('此患者在這一天已經掛號')
  }
}

export interface PatientInput {
  name: string
  gender: Gender
  birthDate: string
  phone: string
}

export interface VisitInput {
  date: string
  time: string
  note: string
}

async function hasCompletedVisit(patientId: string): Promise<boolean> {
  return (await db.visits.where('patientId').equals(patientId).filter((v) => v.status === 'done').count()) > 0
}

async function addVisit(accountId: string, patientId: string, input: VisitInput, firstVisit: boolean): Promise<Visit> {
  const now = Date.now()
  const sameDay = await db.visits.where('[accountId+date]').equals([accountId, input.date]).toArray()
  const queueNo = sameDay.reduce((max, v) => Math.max(max, v.queueNo), 0) + 1
  const visit: Visit = {
    id: uid(),
    accountId,
    patientId,
    queueNo,
    date: input.date,
    time: input.time,
    note: input.note.trim(),
    firstVisit,
    status: 'waiting',
    photoId: null,
    diagnosis: { ...EMPTY_DIAGNOSIS },
    createdAt: now,
    updatedAt: now,
    completedAt: null,
  }
  await db.visits.add(visit)
  return visit
}

/** 新患者：建立病歷並掛號 */
export async function registerNewPatient(accountId: string, patient: PatientInput, visit: VisitInput) {
  return db.transaction('rw', db.patients, db.visits, db.meta, async () => {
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
    const created = await addVisit(accountId, record.id, visit, true)
    return { patient: record, visit: created }
  })
}

/** 既有患者：同一天尚未完成的掛號不重複建立 */
export async function registerExistingPatient(accountId: string, patientId: string, visit: VisitInput): Promise<Visit> {
  return db.transaction('rw', db.patients, db.visits, db.meta, async () => {
    const sameDay = await db.visits.where('[patientId+date]').equals([patientId, visit.date]).toArray()
    const open = sameDay.find((v) => v.status !== 'done')
    if (open) throw new DuplicateVisitError(open)
    return addVisit(accountId, patientId, visit, !(await hasCompletedVisit(patientId)))
  })
}

/** 從患者病歷直接拍攝：沿用今天的掛號，沒有就自動補一筆 */
export async function findOrCreateTodayVisit(accountId: string, patientId: string): Promise<Visit> {
  return db.transaction('rw', db.visits, db.meta, async () => {
    const today = todayKey()
    const sameDay = await db.visits.where('[patientId+date]').equals([patientId, today]).toArray()
    const existing = sameDay.find((v) => v.status !== 'done') ?? sameDay[0]
    if (existing) return existing
    return addVisit(accountId, patientId, { date: today, time: nowTime(), note: '' }, !(await hasCompletedVisit(patientId)))
  })
}

/** 儲存（或替換）這次看診的舌相 */
export async function saveVisitPhoto(visitId: string, processed: ProcessedImage): Promise<void> {
  await db.transaction('rw', db.visits, db.photos, async () => {
    const visit = await db.visits.get(visitId)
    if (!visit) throw new Error('找不到這筆掛號')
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
      photoId: photo.id,
      status: visit.status === 'done' ? 'done' : 'in_progress',
      updatedAt: Date.now(),
    })
    if (visit.photoId) await db.photos.delete(visit.photoId)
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

export async function updatePatient(patientId: string, changes: Partial<PatientInput>): Promise<void> {
  await db.patients.update(patientId, { ...changes, updatedAt: Date.now() })
}
