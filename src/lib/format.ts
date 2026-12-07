import type { Gender, Patient } from '../db/types'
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

export function timeOf(ms: number): string {
  const d = new Date(ms)
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
}
