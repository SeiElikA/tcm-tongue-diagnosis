import type { Location } from 'react-router'
import type { Section } from '../../layouts/AppShell'

export interface RecordRouteState {
  section?: Section
  /** 進入紀錄頁之前的頁面（用來判斷「返回病歷」能不能直接上一頁） */
  from?: string
  saved?: boolean
}

export function readRecordState(location: Location): RecordRouteState {
  return (location.state ?? {}) as RecordRouteState
}

/** 這位患者的病歷頁 */
export const patientPagePath = (patientId: string) => `/patients/${patientId}`

export const SECTION_ROOT: Record<Section, string> = {
  patients: '/patients',
  records: '/records',
  settings: '/settings',
}
