import { useEffect, useMemo, useState } from 'react'
import { Link, Outlet, useMatch, useNavigate, useParams } from 'react-router'
import { Icon } from '../../components/Icon'
import { LinkButton, NavBar, Pill } from '../../components/ui'
import { useDayQueue, type VisitRow } from '../../db/hooks'
import type { VisitStatus } from '../../db/types'
import { useIsTablet, useToday } from '../../hooks/common'
import { useAccount } from '../../lib/auth'
import { cn } from '../../lib/cn'
import { formatDateWeekday } from '../../lib/dates'
import { patientLabel, queueLabel, STATUS_META } from '../../lib/format'
import { MenuButton } from '../../layouts/AppShell'

type Filter = 'all' | VisitStatus

const FILTERS: { value: Filter; label: string }[] = [
  { value: 'all', label: '全部' },
  { value: 'in_progress', label: '看診中' },
  { value: 'waiting', label: '待看診' },
  { value: 'done', label: '已完成' },
]

/**
 * 今日掛號。
 * 手機：名單頁，點選後進入患者病歷閱覽。
 * 平板：左側名單＋右側患者病歷（免切頁）。
 */
export function TodayLayout() {
  const account = useAccount()
  const today = useToday()
  const rows = useDayQueue(account.id, today)
  const { visitId } = useParams()
  const isNew = !!useMatch('/today/new')
  const isTablet = useIsTablet()
  const navigate = useNavigate()
  const [filter, setFilter] = useState<Filter>('all')

  const counts = useMemo(() => {
    const c = { all: 0, in_progress: 0, waiting: 0, done: 0 }
    rows?.forEach((r) => {
      c.all += 1
      c[r.visit.status] += 1
    })
    return c
  }, [rows])

  const visible = rows?.filter((r) => filter === 'all' || r.visit.status === filter)

  // 平板：沒有選取時自動選第一位
  useEffect(() => {
    if (isTablet && !visitId && !isNew && rows && rows.length > 0) {
      navigate(`/today/${rows[0].visit.id}`, { replace: true })
    }
  }, [isTablet, visitId, isNew, rows, navigate])

  // 選取的掛號已不在今天的名單（例如跨日）：回到名單
  useEffect(() => {
    if (visitId && rows && !rows.some((r) => r.visit.id === visitId)) navigate('/today', { replace: true })
  }, [visitId, rows, navigate])

  const listOnly = !visitId && !isNew

  return (
    <div className="flex h-full min-h-0">
      <section
        className={cn(
          'min-h-0 w-full flex-col md:flex md:w-[300px] md:shrink-0 md:border-r md:border-line md:bg-screen xl:w-[330px]',
          listOnly ? 'flex' : 'hidden',
        )}
      >
        <NavBar className="md:hidden" title="今日掛號" left={<MenuButton />} />

        <div className="flex min-h-0 flex-1 flex-col gap-3 px-4 pb-3 pt-4 md:gap-2.5 md:px-5 md:pb-6 md:pt-[22px]">
          {/* 標題：手機是日期，平板是大標＋日期 */}
          <p className="type-title text-ink md:hidden">{formatDateWeekday(today)}</p>
          <div className="hidden flex-col gap-0.5 pb-1.5 md:flex">
            <h1 className="type-step text-ink">今日掛號</h1>
            <p className="type-caption text-ink-secondary">
              {formatDateWeekday(today)}・ 共 {counts.all} 位
            </p>
          </div>

          <div className="flex shrink-0 gap-2 overflow-x-auto scrollbar-none md:gap-1.5">
            {FILTERS.map((f) => {
              const active = filter === f.value
              return (
                <button
                  key={f.value}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setFilter(f.value)}
                  className={cn(
                    'shrink-0 rounded-2xl px-2.5 py-1.5 type-micro md:rounded-[14px]',
                    active ? 'bg-primary text-on-primary' : 'border border-line bg-field text-ink-secondary',
                  )}
                >
                  {f.label} {counts[f.value]}
                </button>
              )
            })}
          </div>

          <ul className="-mx-4 flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto px-4 pb-1 md:-mx-5 md:gap-2.5 md:px-5">
            {visible?.map((row) => (
              <li key={row.visit.id}>
                <QueueRow row={row} selected={row.visit.id === visitId} />
              </li>
            ))}
            {rows && rows.length === 0 && (
              <li className="flex flex-1 flex-col items-center justify-center gap-1 py-10 text-center">
                <p className="type-heading text-ink-secondary">今天還沒有掛號</p>
                <p className="type-caption text-ink-muted">按下方「新增掛號」建立</p>
              </li>
            )}
            {rows && rows.length > 0 && visible?.length === 0 && (
              <li className="py-10 text-center type-caption text-ink-muted">沒有符合的掛號</li>
            )}
          </ul>

          <LinkButton to="/today/new" icon="plus20White" block>
            新增掛號
          </LinkButton>
          <div className="h-[env(safe-area-inset-bottom)] shrink-0 md:hidden" />
        </div>
      </section>

      <div className={cn('min-w-0 flex-1 flex-col', listOnly ? 'hidden md:flex' : 'flex')}>
        <Outlet />
        {!visitId && !isNew && rows?.length === 0 && <EmptyDetail />}
      </div>
    </div>
  )
}

function QueueRow({ row, selected }: { row: VisitRow; selected: boolean }) {
  const { visit, patient } = row
  const meta = STATUS_META[visit.status]
  const done = visit.status === 'done'
  const inProgress = visit.status === 'in_progress'
  // 手機：看診中的列加 1.5px 橘框；平板：選取的列用 primary/soft 底＋1.5px primary/strong 框
  const frame = selected
    ? inProgress
      ? 'border-[1.5px] border-orange bg-card md:border-primary-strong md:bg-primary-soft'
      : 'border border-line bg-card md:border-[1.5px] md:border-primary-strong md:bg-primary-soft'
    : inProgress
      ? 'border-[1.5px] border-orange bg-card md:border md:border-line'
      : 'border border-line bg-card'
  return (
    <Link
      to={`/today/${visit.id}`}
      replace={selected}
      aria-current={selected ? 'true' : undefined}
      className={cn(
        'flex w-full items-center gap-3 rounded-xl py-2.5 pl-3 pr-2.5 transition-colors md:gap-2.5 md:p-2.5',
        frame,
        done && (selected ? 'opacity-55 md:opacity-100' : 'opacity-55'),
      )}
    >
      <span className="flex size-[38px] shrink-0 items-center justify-center rounded-full bg-raised type-label text-ink md:size-[34px]">
        {queueLabel(visit.queueNo)}
      </span>
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="flex min-w-0 items-center gap-1.5">
          <span className="truncate type-heading text-ink md:type-label">{patientLabel(patient)}</span>
          {visit.firstVisit && !done && <Pill tone="orange">初診</Pill>}
        </span>
        <span className="truncate type-caption text-ink-secondary">
          <span className="md:hidden">掛號 ID </span>
          {patient.chartNo} ・ {visit.time}
        </span>
      </span>
      <Pill tone={meta.tone}>{meta.label}</Pill>
      <Icon name="chevronRight18Muted" className="md:hidden" />
    </Link>
  )
}

function EmptyDetail() {
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-3 p-6 text-center">
      <div className="flex size-[72px] items-center justify-center rounded-full bg-primary-soft">
        <Icon name="calendar20Blue" size={32} />
      </div>
      <p className="type-title text-ink">今天還沒有掛號</p>
      <p className="type-body text-ink-secondary">新增掛號後，可在這裡檢視病歷與拍攝舌相。</p>
      <LinkButton to="/today/new" icon="plus20White">
        新增掛號
      </LinkButton>
    </div>
  )
}
