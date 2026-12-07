export type Gender = 'M' | 'F'

/**
 * 看診狀態：
 * - waiting：已建立、尚未拍攝（也包含舊版「掛號」留下、還沒看診的資料）
 * - in_progress：已拍攝舌相，診斷尚未儲存（草稿）
 * - done：已儲存的看診紀錄
 */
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
  /** 病歷號（6 碼，依帳號遞增；患者的固定編號） */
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
  /** YYYY-MM-DD（本地時間） */
  date: string
  /** HH:mm */
  time: string
  status: VisitStatus
  /** 代表舌相照片；這次看診的其他照片以 Photo.visitId 關聯 */
  photoId: string | null
  diagnosis: Diagnosis
  createdAt: number
  updatedAt: number
  completedAt: number | null
  /** 以下為舊版「掛號」欄位，新資料不再寫入，只為了讀取舊資料與備份而保留 */
  queueNo?: number
  note?: string
  firstVisit?: boolean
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
