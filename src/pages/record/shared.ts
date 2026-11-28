import type { Location } from 'react-router'
import type { Visit } from '../../db/types'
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

/** 這位患者的病歷頁：今天有掛號且從今日掛號進來時回到今日掛號，否則到患者病歷 */
export function patientPagePath(section: Section | undefined, patientId: string, todayVisit?: Visit): string {
  if (section === 'today' && todayVisit) return `/today/${todayVisit.id}`
  return `/patients/${patientId}`
}

export const SECTION_ROOT: Record<Section, string> = {
  today: '/today',
  patients: '/patients',
  records: '/records',
  settings: '/settings',
}
