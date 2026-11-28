import type { Gender, Patient, VisitStatus } from '../db/types'
import type { Tone } from '../components/ui'
import { ageOn, todayKey } from './dates'

export const genderLabel = (g: Gender) => (g === 'M' ? '男' : '女')

/** 王○明（男／43歲） */
export function patientLabel(p: Pick<Patient, 'name' | 'gender' | 'birthDate'>, on: string = todayKey()): string {
  return `${p.name}（${genderLabel(p.gender)}／${ageOn(p.birthDate, on)}歲）`
}

/** 0912-***-678：清單與病歷頁只顯示頭尾 */
export function maskPhone(phone: string): string {
  const digits = phone.replace(/\D/g, '')
  if (digits.length < 7) return phone
  return `${digits.slice(0, 4)}-***-${digits.slice(-3)}`
}

export const surname = (name: string) => Array.from(name.trim())[0] ?? '?'

export const queueLabel = (n: number) => String(n).padStart(2, '0')

export const STATUS_META: Record<VisitStatus, { label: string; tone: Tone; order: number }> = {
  in_progress: { label: '看診中', tone: 'orange', order: 0 },
  waiting: { label: '待看診', tone: 'blue', order: 1 },
  done: { label: '已完成', tone: 'green', order: 2 },
}

export function timeOf(ms: number): string {
  const d = new Date(ms)
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
}
