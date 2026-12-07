import type { Diagnosis } from '../db/types'

export interface DiagnosisField {
  key: keyof Diagnosis
  /** 填寫頁的欄位名稱 */
  label: string
  /** 紀錄頁的欄位名稱 */
  recordLabel: string
  placeholder: string
  /** 每個欄位下方的「常用」選項，點了帶入欄位 */
  chips: string[]
}

export const DIAGNOSIS_FIELDS: DiagnosisField[] = [
  {
    key: 'description',
    label: '看診描述',
    recordLabel: '看診症狀',
    placeholder: '主訴與症狀，例如：胃脹、噯氣、食慾不振',
    chips: ['胃脹', '噯氣', '食慾不振', '頭暈', '失眠', '疲倦', '口乾', '便秘'],
  },
  {
    key: 'tongue',
    label: '舌象紀錄',
    recordLabel: '舌象紀錄',
    placeholder: '請描述舌質、舌苔、舌形',
    chips: ['舌質淡紅', '舌紅', '苔白膩', '苔薄白', '苔黃', '齒痕', '裂紋'],
  },
  {
    key: 'pulse',
    label: '脈象紀錄',
    recordLabel: '脈象紀錄',
    placeholder: '例如：脈弦滑、沉緩',
    chips: ['脈弦滑', '沉緩', '脈細', '脈浮', '脈數'],
  },
  {
    key: 'prescription',
    label: '處方箋',
    recordLabel: '處方箋紀錄',
    placeholder: '藥名與劑量、服法與日數',
    chips: ['藿香正氣散', '半夏瀉心湯', '香砂六君子湯', '茯苓', '每日 3 次', '飯後溫服', '共 5 日份'],
  },
]

/** 點常用詞：接在現有內容後面，用頓號分隔；已存在就不重複加 */
export function appendPhrase(current: string, phrase: string): string {
  const trimmed = current.trimEnd()
  if (!trimmed) return phrase
  if (trimmed.split(/[、，,。；;\s]+/).includes(phrase)) return current
  const endsWithPunct = /[、，,。；;]$/.test(trimmed)
  return `${trimmed}${endsWithPunct ? '' : '、'}${phrase}`
}

export function missingFields(d: Diagnosis): DiagnosisField[] {
  return DIAGNOSIS_FIELDS.filter((f) => !d[f.key].trim())
}
