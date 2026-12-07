import { useState } from 'react'
import { useLocation, useNavigate, useParams } from 'react-router'
import { PhotoImage, PhotoSideNav, Swipeable } from '../../components/Photo'
import { Button, NavBar, NavIconButton, Tag } from '../../components/ui'
import { VisitPhotos } from '../../components/VisitPhotos'
import { byNewest, otherRecords, relativeLabel, useVisitDetail } from '../../db/hooks'
import type { Visit } from '../../db/types'
import { useIsTablet } from '../../hooks/common'
import { cn } from '../../lib/cn'
import { formatDate, formatMonthDay } from '../../lib/dates'
import { DIAGNOSIS_FIELDS } from '../../lib/diagnosis'
import { Breadcrumb, SECTION_LABEL, TabletHeader } from '../../layouts/AppShell'
import { patientPagePath, readRecordState, SECTION_ROOT } from './shared'

/**
 * 05 舌相對照：
 * 以這次看診為基準，從前後次看診的代表舌相中選一次來對照（預設前一次）。
 * 兩邊都可以再切換到那次看診的其他照片，只影響對照畫面，不會改動紀錄。
 */
export function ComparePage() {
  const { visitId } = useParams()
  const detail = useVisitDetail(visitId)
  const navigate = useNavigate()
  const location = useLocation()
  const isTablet = useIsTablet()
  const state = readRecordState(location)
  const section = state.section ?? 'records'
  const [pickedId, setPickedId] = useState<string | null>(null)

  if (detail === undefined) return null
  if (detail === null) return <p className="p-6 text-center type-body text-ink-secondary">找不到這筆看診紀錄</p>

  const { visit, patient, visits } = detail
  /** 可以拿來對照的看診（新到舊） */
  const others = otherRecords(visits, visit)
  // 預設：前一次；沒有更早的就用最接近的後一次
  const defaultOther = others.find((v) => byNewest(v, visit) > 0) ?? others[others.length - 1]
  const current = (others.find((v) => v.id === pickedId) ?? defaultOther) as Visit | undefined
  const index = current ? others.indexOf(current) : -1
  const older = () => index < others.length - 1 && setPickedId(others[index + 1].id)
  const newer = () => index > 0 && setPickedId(others[index - 1].id)
  const back = () => (location.key !== 'default' ? navigate(-1) : navigate(`/records/${visit.id}`, { replace: true, state }))

  const currentLabel = current ? relativeLabel(visits, visit, current) : ''
  const currentIsOlder = current ? byNewest(current, visit) > 0 : true

  /** 前後次看診的代表舌相，點選要對照的那一次 */
  const picker = others.length > 0 && (
    <div className={cn('flex w-full flex-col gap-2.5 border border-line bg-card', isTablet ? 'rounded-2xl p-3.5' : 'rounded-[14px] p-3')}>
      <div className="flex items-center justify-between gap-2">
        <p className="type-heading text-ink">選擇對照的看診</p>
        <p className="type-caption text-ink-muted">前後共 {others.length} 次 ・ 顯示代表舌相</p>
      </div>
      <div className="flex w-full items-start gap-2.5 overflow-x-auto pb-0.5 scrollbar-none" role="listbox" aria-label="選擇對照的看診">
        {others.map((v) => {
          const active = v.id === current?.id
          return (
            <button
              key={v.id}
              type="button"
              role="option"
              aria-selected={active}
              onClick={() => setPickedId(v.id)}
              className="flex shrink-0 flex-col items-center gap-1"
            >
              <span
                className={cn(
                  'relative block overflow-hidden rounded-[10px] border-2 transition-colors',
                  isTablet ? 'h-[66px] w-[92px]' : 'h-[58px] w-[76px]',
                  active ? 'border-primary-strong' : 'border-line',
                )}
              >
                <PhotoImage photoId={v.photoId} className="rounded-lg" />
              </span>
              <span className={cn('type-micro', active ? 'text-primary-strong' : 'text-ink-secondary')}>
                {relativeLabel(visits, visit, v)} ・ {formatMonthDay(v.date)}
              </span>
            </button>
          )
        })}
      </div>
    </div>
  )

  /** 對照的那一次：照片可左右切換到更早／較新的看診，下方縮圖切換同一次的其他照片 */
  const otherPhotos = (large: boolean) =>
    current && (
      <VisitPhotos
        key={current.id}
        visit={current}
        mainClassName={large ? 'h-[232px]' : 'h-[180px]'}
        rounded={large ? 'rounded-xl' : 'rounded-[10px]'}
        renderMain={(main) => (
          <Swipeable onPrev={older} onNext={newer}>
            {main}
          </Swipeable>
        )}
        overlay={
          <>
            <PhotoSideNav
              direction="prev"
              label="較早"
              large={large}
              className={large ? 'left-2.5' : 'left-1.5'}
              disabled={index >= others.length - 1}
              onClick={older}
            />
            <PhotoSideNav
              direction="next"
              label="較新"
              large={large}
              className={large ? 'right-2.5' : 'right-1.5'}
              disabled={index <= 0}
              onClick={newer}
            />
          </>
        }
      />
    )

  if (isTablet) {
    const otherCard = current && (
      <div className="flex min-w-0 flex-1 flex-col gap-2.5 rounded-2xl border border-line bg-card p-3.5">
        <div className="flex items-center gap-2">
          <span className="rounded-xl bg-raised px-2.5 py-1 type-micro text-ink-secondary">{currentLabel}</span>
          <span className="type-heading text-ink">{formatDate(current.date)}</span>
        </div>
        {otherPhotos(true)}
        <p className="type-micro text-ink-muted">對照的看診 ・ 左右切換其他次，縮圖切換同次照片</p>
        <RecordList visit={current} />
      </div>
    )
    const baseCard = (
      <div className="flex min-w-0 flex-1 flex-col gap-2.5 rounded-2xl border-[1.5px] border-primary-strong bg-card p-3.5">
        <div className="flex items-center gap-2">
          <span className="rounded-xl bg-primary px-2.5 py-1 type-micro text-on-primary">所選紀錄</span>
          <span className="type-heading text-ink">{formatDate(visit.date)}</span>
        </div>
        <VisitPhotos visit={visit} mainClassName="h-[232px]" />
        <p className="type-micro text-ink-muted">本次看診紀錄 ・ 固定為比對基準</p>
        <RecordList visit={visit} />
      </div>
    )
    return (
      <div className="flex min-h-0 flex-1 flex-col gap-[18px] overflow-y-auto px-5 pb-7 pt-[22px] xl:px-7">
        <TabletHeader
          breadcrumb={
            <Breadcrumb
              items={[
                { label: SECTION_LABEL[section], to: SECTION_ROOT[section] },
                { label: patient.name, to: patientPagePath(patient.id) },
                { label: '看診紀錄' },
              ]}
            />
          }
          title="舌相對照"
          chips={<span className="type-caption text-ink-secondary">選一次看診的代表舌相來對照，兩邊都能切換照片</span>}
          actions={
            <Button variant="outline" icon="back20Blue" onClick={back}>
              返回看診紀錄
            </Button>
          }
        />
        {current ? (
          <>
            {picker}
            {/* 依時間由左到右：較早的在左、較新的在右 */}
            <div className="flex w-full flex-col gap-4 lg:flex-row lg:items-stretch">
              {currentIsOlder ? (
                <>
                  {otherCard}
                  {baseCard}
                </>
              ) : (
                <>
                  {baseCard}
                  {otherCard}
                </>
              )}
            </div>
          </>
        ) : (
          <NoOthers />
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
          <VisitPhotos visit={visit} mainClassName="h-[180px]" rounded="rounded-[10px]" />
          <p className="type-body text-ink">診斷：{visit.diagnosis.description || '—'}</p>
        </div>
        {current ? (
          <>
            {picker}
            <div className="flex w-full flex-col gap-2.5 rounded-[14px] border border-line bg-card p-3">
              <div className="flex items-center gap-2">
                <Tag tone="muted">{currentLabel}</Tag>
                <span className="type-heading text-ink">{formatDate(current.date)}</span>
              </div>
              {otherPhotos(false)}
              <p className="type-micro text-ink-muted">
                第 {index + 1} / {others.length} 次 ・ 左右滑動切換其他次看診
              </p>
              <p className="type-body text-ink">診斷：{current.diagnosis.description || '—'}</p>
            </div>
          </>
        ) : (
          <NoOthers />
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

function NoOthers() {
  return (
    <div className="flex flex-col items-center gap-2 rounded-2xl border border-dashed border-line bg-card p-8 text-center">
      <p className="type-heading text-ink">尚無可對照的紀錄</p>
      <p className="type-caption text-ink-muted">這是此患者唯一的一筆舌相紀錄</p>
    </div>
  )
}
