import { useLiveQuery } from 'dexie-react-hooks'
import { useParams } from 'react-router'
import { db } from '../../db/db'
import { PatientDetail } from '../patient/PatientDetail'

/** /today/:visitId → 該掛號患者的病歷閱覽 */
export function TodayVisitRoute() {
  const { visitId } = useParams()
  const visit = useLiveQuery(() => (visitId ? db.visits.get(visitId) : undefined), [visitId])
  if (!visit) return null
  return <PatientDetail key={visit.patientId} patientId={visit.patientId} visit={visit} section="today" />
}
