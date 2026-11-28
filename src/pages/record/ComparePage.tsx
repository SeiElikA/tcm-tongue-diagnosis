import { useState } from 'react'
import { useLocation, useNavigate, useParams } from 'react-router'
import { PagerDots, PhotoImage, PhotoSideNav, Swipeable } from '../../components/Photo'
import { Button, NavBar, NavIconButton, Tag } from '../../components/ui'
import { recordsBefore, useVisitDetail } from '../../db/hooks'
import type { Visit } from '../../db/types'
import { useIsTablet, useToday } from '../../hooks/common'
import { cn } from '../../lib/cn'
import { formatDate } from '../../lib/dates'
import { DIAGNOSIS_FIELDS } from '../../lib/diagnosis'
import { Breadcrumb, SECTION_LABEL, TabletHeader } from '../../layouts/AppShell'
import { patientPagePath, readRecordState, SECTION_ROOT } from './shared'

const prevLabel = (index: number) => (index === 0 ? '前一次' : `前 ${index + 1} 次`)

/** 05 相鄰兩次舌相對照：預設比對前一次，可左右滑動切換更早紀錄 */
export function ComparePage() {
  const { visitId } = useParams()
  const detail = useVisitDetail(visitId)
  const navigate = useNavigate()
  const location = useLocation()
  const isTablet = useIsTablet()
  const today = useToday()
  const state = readRecordState(location)
  const section = state.section ?? 'records'
  const [index, setIndex] = useState(0)

  if (detail === undefined) return null
  if (detail === null) return <p className="p-6 text-center type-body text-ink-secondary">找不到這筆看診紀錄</p>

  const { visit, patient, visits } = detail
  const previous = recordsBefore(visits, visit)
  const current = previous[Math.min(index, previous.length - 1)] as Visit | undefined
  const older = () => setIndex((i) => Math.min(i + 1, previous.length - 1))
  const newer = () => setIndex((i) => Math.max(i - 1, 0))
  const back = () => (location.key !== 'default' ? navigate(-1) : navigate(`/records/${visit.id}`, { replace: true, state }))
  const todayVisit = visits.find((v) => v.date === today)

  const carousel = (large: boolean) =>
    current && (
      <Swipeable onPrev={older} onNext={newer}>
        <div className={cn('relative w-full overflow-hidden', large ? 'h-[232px] rounded-xl' : 'h-[180px] rounded-[10px]')}>
          <PhotoImage photoId={current.photoId} full className={large ? 'rounded-xl' : 'rounded-[10px]'} />
          <PhotoSideNav direction="prev" large={large} className={large ? 'left-2.5' : 'left-1.5'} disabled={index >= previous.length - 1} onClick={older} />
          <PhotoSideNav direction="next" large={large} className={large ? 'right-2.5' : 'right-1.5'} disabled={index === 0} onClick={newer} />
        </div>
      </Swipeable>
    )

  const pager = (
    <div className="flex w-full items-center justify-between gap-2">
      <div className="flex min-w-0 items-center gap-1.5">
        <PagerDots total={previous.length} activeFromNewest={index} />
        <span className="truncate type-micro text-ink-muted">左右滑動切換更早紀錄</span>
      </div>
      <span className="shrink-0 type-micro text-ink-secondary">
        {prevLabel(index)} ・ {index + 1} / {previous.length}
      </span>
    </div>
  )

  if (isTablet) {
    return (
      <div className="flex min-h-0 flex-1 flex-col gap-[18px] overflow-y-auto px-5 pb-7 pt-[22px] xl:px-7">
        <TabletHeader
          breadcrumb={
            <Breadcrumb
              items={[
                { label: SECTION_LABEL[section], to: SECTION_ROOT[section] },
                { label: patient.name, to: patientPagePath(section, patient.id, todayVisit) },
                { label: '看診紀錄' },
              ]}
            />
          }
          title="舌相對照"
          chips={<span className="type-caption text-ink-secondary">預設比對前一次，可左右滑動切換更早紀錄</span>}
          actions={
            <Button variant="outline" icon="back20Blue" onClick={back}>
              返回看診紀錄
            </Button>
          }
        />
        {current ? (
          <div className="flex w-full flex-col gap-4 lg:flex-row lg:items-stretch">
            <div className="flex min-w-0 flex-1 flex-col gap-2.5 rounded-2xl border border-line bg-card p-3.5">
              <div className="flex items-center gap-2">
                <span className="rounded-xl bg-raised px-2.5 py-1 type-micro text-ink-secondary">{prevLabel(index)}</span>
                <span className="type-heading text-ink">{formatDate(current.date)}</span>
              </div>
              {carousel(true)}
              {pager}
              <RecordList visit={current} />
            </div>
            <div className="flex min-w-0 flex-1 flex-col gap-2.5 rounded-2xl border-[1.5px] border-primary-strong bg-card p-3.5">
              <div className="flex items-center gap-2">
                <span className="rounded-xl bg-primary px-2.5 py-1 type-micro text-on-primary">所選紀錄</span>
                <span className="type-heading text-ink">{formatDate(visit.date)}</span>
              </div>
              <span className="relative block h-[232px] w-full overflow-hidden rounded-xl">
                <PhotoImage photoId={visit.photoId} full className="rounded-xl" />
              </span>
              <p className="type-micro text-ink-muted">本次看診紀錄 ・ 固定為比對基準</p>
              <RecordList visit={visit} />
            </div>
          </div>
        ) : (
          <NoPrevious />
        )}
      </div>
    )
  }

  return (
    <div className="flex h-full min-h-0 flex-col">
      <NavBar title="舌相對照" left={<NavIconButton icon="chevronLeft24" label="返回" onClick={back} />} />
      <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto px-4 pb-3 pt-3.5">
        <div className="flex w-full flex-col gap-2.5 rounded-[14px] border border-line bg-card p-3">
          <div className="flex items-center gap-2">
            <Tag tone="solid">所選紀錄</Tag>
            <span className="type-heading text-ink">{formatDate(visit.date)}</span>
          </div>
          <span className="relative block h-[180px] w-full overflow-hidden rounded-[10px]">
            <PhotoImage photoId={visit.photoId} full className="rounded-[10px]" />
          </span>
          <p className="type-body text-ink">診斷：{visit.diagnosis.description || '—'}</p>
        </div>
        {current ? (
          <div className="flex w-full flex-col gap-2.5 rounded-[14px] border border-line bg-card p-3">
            <div className="flex items-center gap-2">
              <Tag tone="muted">{prevLabel(index)}</Tag>
              <span className="type-heading text-ink">{formatDate(current.date)}</span>
            </div>
            {carousel(false)}
            {pager}
            <p className="type-body text-ink">診斷：{current.diagnosis.description || '—'}</p>
          </div>
        ) : (
          <NoPrevious />
        )}
      </div>
      <div className="px-4 pb-[calc(12px+env(safe-area-inset-bottom))]">
        <Button block onClick={back}>
          返回看診紀錄
        </Button>
      </div>
    </div>
  )
}

function RecordList({ visit }: { visit: Visit }) {
  return (
    <div className="flex w-full flex-col border-t border-line">
      {DIAGNOSIS_FIELDS.map((f, i) => (
        <div key={f.key} className={cn('flex flex-col gap-[3px] py-[9px]', i < DIAGNOSIS_FIELDS.length - 1 && 'border-b border-line')}>
          <p className="text-[11px] leading-[1.3] text-primary-strong">{f.recordLabel}</p>
          <p className="whitespace-pre-wrap break-words type-body text-ink">{visit.diagnosis[f.key] || '—'}</p>
        </div>
      ))}
    </div>
  )
}

function NoPrevious() {
  return (
    <div className="flex flex-col items-center gap-2 rounded-2xl border border-dashed border-line bg-card p-8 text-center">
      <p className="type-heading text-ink">尚無可對照的紀錄</p>
      <p className="type-caption text-ink-muted">這是此患者的第一筆舌相紀錄</p>
    </div>
  )
}
