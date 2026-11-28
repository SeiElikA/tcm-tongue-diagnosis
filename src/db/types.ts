export type Gender = 'M' | 'F'

/** 待看診 → 看診中（已拍攝、尚未儲存）→ 已完成 */
export type VisitStatus = 'waiting' | 'in_progress' | 'done'

export interface Account {
  id: string
  /** 醫師姓名 */
  name: string
  /** 登入帳號（小寫） */
  username: string
  passwordHash: string
  passwordSalt: string
  recoveryHash: string
  recoverySalt: string
  kdfIterations: number
  createdAt: number
  updatedAt: number
}

export interface Patient {
  id: string
  accountId: string
  /** 掛號 ID（6 碼，依帳號遞增；患者的固定編號） */
  chartNo: string
  name: string
  gender: Gender
  /** YYYY-MM-DD */
  birthDate: string
  phone: string
  createdAt: number
  updatedAt: number
}

export interface Diagnosis {
  /** 看診描述 */
  description: string
  /** 舌象紀錄 */
  tongue: string
  /** 脈象紀錄 */
  pulse: string
  /** 處方箋 */
  prescription: string
}

export interface Visit {
  id: string
  accountId: string
  patientId: string
  /** 當日看診序號 */
  queueNo: number
  /** YYYY-MM-DD（本地時間） */
  date: string
  /** HH:mm */
  time: string
  /** 掛號備註（主訴、過敏史等） */
  note: string
  firstVisit: boolean
  status: VisitStatus
  photoId: string | null
  diagnosis: Diagnosis
  createdAt: number
  updatedAt: number
  completedAt: number | null
}

export interface Photo {
  id: string
  accountId: string
  patientId: string
  visitId: string
  image: Blob
  thumb: Blob
  width: number
  height: number
  createdAt: number
}

export interface Meta {
  key: string
  value: string | number | boolean | null
}

export const EMPTY_DIAGNOSIS: Diagnosis = {
  description: '',
  tongue: '',
  pulse: '',
  prescription: '',
}
