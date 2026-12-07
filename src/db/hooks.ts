import { useLiveQuery } from 'dexie-react-hooks'
import { db } from './db'
import type { Patient, Visit } from './types'

export interface VisitRow {
  visit: Visit
  patient: Patient
}

/** 新到舊 */
export function byNewest(a: Visit, b: Visit): number {
  return b.date.localeCompare(a.date) || b.time.localeCompare(a.time) || b.createdAt - a.createdAt
}

/** 已完成且有舌相的紀錄 */
export const isRecord = (v: Visit) => v.status === 'done' && !!v.photoId

/** 這次是該患者的第幾次看診（之前完成的次數 + 1） */
export function visitOrdinal(visits: Visit[], visit: Visit): number {
  return visits.filter((v) => v.id !== visit.id && v.status === 'done' && byNewest(v, visit) > 0).length + 1
}

/** 早於這次看診的紀錄（新到舊） */
export function recordsBefore(visits: Visit[], visit: Visit): Visit[] {
  return visits.filter((v) => v.id !== visit.id && isRecord(v) && byNewest(v, visit) > 0).sort(byNewest)
}

/** 這位患者除了這次以外的所有紀錄（新到舊），用來挑選對照對象 */
export function otherRecords(visits: Visit[], visit: Visit): Visit[] {
  return visits.filter((v) => v.id !== visit.id && isRecord(v)).sort(byNewest)
}

/**
 * other 相對於 base 是「前 N 次」還是「後 N 次」。
 * 以有舌相的紀錄計算，base 本身不一定要是已完成的紀錄。
 */
export function relativeLabel(visits: Visit[], base: Visit, other: Visit): string {
  const older = byNewest(other, base) > 0
  const between = visits.filter(
    (v) =>
      v.id !== base.id &&
      v.id !== other.id &&
      isRecord(v) &&
      (older ? byNewest(v, base) > 0 && byNewest(v, other) < 0 : byNewest(v, base) < 0 && byNewest(v, other) > 0),
  ).length
  const n = between + 1
  if (older) return n === 1 ? '前一次' : `前 ${n} 次`
  return n === 1 ? '後一次' : `後 ${n} 次`
}

async function attachPatients(visits: Visit[]): Promise<VisitRow[]> {
  const ids = [...new Set(visits.map((v) => v.patientId))]
  const patients = await db.patients.bulkGet(ids)
  const map = new Map<string, Patient>()
  patients.forEach((p) => p && map.set(p.id, p))
  return visits.filter((v) => map.has(v.patientId)).map((v) => ({ visit: v, patient: map.get(v.patientId)! }))
}

export interface PatientHistory {
  patient: Patient
  /** 所有看診（新到舊），包含尚未儲存的草稿 */
  visits: Visit[]
  /** 有舌相的完成紀錄（新到舊） */
  records: Visit[]
}

/** undefined = 載入中；null = 找不到 */
export function usePatientHistory(patientId: string | undefined): PatientHistory | null | undefined {
  return useLiveQuery(async () => {
    if (!patientId) return null
    const patient = await db.patients.get(patientId)
    if (!patient) return null
    const visits = (await db.visits.where('patientId').equals(patientId).toArray()).sort(byNewest)
    return { patient, visits, records: visits.filter(isRecord) }
  }, [patientId])
}

export interface VisitDetail extends PatientHistory {
  visit: Visit
}

export function useVisitDetail(visitId: string | undefined): VisitDetail | null | undefined {
  return useLiveQuery(async () => {
    if (!visitId) return null
    const visit = await db.visits.get(visitId)
    if (!visit) return null
    const patient = await db.patients.get(visit.patientId)
    if (!patient) return null
    const visits = (await db.visits.where('patientId').equals(visit.patientId).toArray()).sort(byNewest)
    return { visit, patient, visits, records: visits.filter(isRecord) }
  }, [visitId])
}

export interface VisitPhotoRef {
  id: string
  createdAt: number
}

/** 這次看診的所有舌相（依拍攝順序）。undefined = 載入中 */
export function useVisitPhotos(visitId: string | undefined): VisitPhotoRef[] | undefined {
  return useLiveQuery(async () => {
    if (!visitId) return []
    const photos = await db.photos.where('visitId').equals(visitId).toArray()
    return photos.map((p) => ({ id: p.id, createdAt: p.createdAt })).sort((a, b) => a.createdAt - b.createdAt)
  }, [visitId])
}

export interface PatientStats {
  patient: Patient
  /** 最近一次完成看診的日期 */
  lastVisit: string | null
  /** 完成的看診次數 */
  doneCount: number
}

export function usePatientsWithStats(accountId: string): PatientStats[] | undefined {
  return useLiveQuery(async () => {
    const [patients, visits] = await Promise.all([
      db.patients.where('accountId').equals(accountId).toArray(),
      db.visits.where('accountId').equals(accountId).toArray(),
    ])
    const stats = new Map<string, { last: string | null; done: number }>()
    for (const v of visits) {
      if (v.status !== 'done') continue
      const s = stats.get(v.patientId) ?? { last: null, done: 0 }
      if (!s.last || v.date > s.last) s.last = v.date
      s.done += 1
      stats.set(v.patientId, s)
    }
    return patients.map((patient) => ({
      patient,
      lastVisit: stats.get(patient.id)?.last ?? null,
      doneCount: stats.get(patient.id)?.done ?? 0,
    }))
  }, [accountId])
}

/** 舌相紀錄：所有有照片的完成紀錄（新到舊） */
export function useGallery(accountId: string): VisitRow[] | undefined {
  return useLiveQuery(async () => {
    const visits = await db.visits.where('accountId').equals(accountId).filter(isRecord).toArray()
    return (await attachPatients(visits)).sort((a, b) => byNewest(a.visit, b.visit))
  }, [accountId])
}

export function usePhotoCount(accountId: string): number | undefined {
  return useLiveQuery(() => db.photos.where('accountId').equals(accountId).count(), [accountId])
}

export function useMeta(key: string) {
  return useLiveQuery(async () => (await db.meta.get(key))?.value ?? null, [key])
}
