import { useEffect, useMemo, useState } from 'react'
import { Link, Outlet, useMatch, useNavigate, useParams } from 'react-router'
import { Icon } from '../../components/Icon'
import { LinkButton, NavBar, SearchField, SelectPill } from '../../components/ui'
import { usePatientsWithStats, type PatientStats } from '../../db/hooks'
import { useIsTablet } from '../../hooks/common'
import { useAccount } from '../../lib/auth'
import { cn } from '../../lib/cn'
import { formatDate, formatMonthDay } from '../../lib/dates'
import { patientLabel, surname } from '../../lib/format'
import { MenuButton } from '../../layouts/AppShell'
import { PatientDetail } from '../patient/PatientDetail'

type Sort = 'recent' | 'name' | 'chart'

const SORTS: { value: Sort; label: string }[] = [
  { value: 'recent', label: '最近看診' },
  { value: 'name', label: '姓名' },
  { value: 'chart', label: '病歷號' },
]

const collator = new Intl.Collator('zh-Hant-TW')

/** 患者病歷（首頁）：手機是清單頁；平板左側清單＋右側病歷。在這裡新增患者 */
export function PatientsLayout() {
  const account = useAccount()
  const stats = usePatientsWithStats(account.id)
  const { patientId } = useParams()
  const isNew = !!useMatch('/patients/new')
  const isTablet = useIsTablet()
  const navigate = useNavigate()
  const [query, setQuery] = useState('')
  const [sort, setSort] = useState<Sort>('recent')

  const list = useMemo(() => {
    if (!stats) return undefined
    const q = query.trim().toLowerCase()
    const digits = q.replace(/\D/g, '')
    const filtered = q
      ? stats.filter(
          ({ patient: p }) =>
            p.name.toLowerCase().includes(q) ||
            p.chartNo.includes(q) ||
            (digits.length >= 3 && p.phone.replace(/\D/g, '').includes(digits)),
        )
      : stats
    return [...filtered].sort((a, b) => {
      if (sort === 'name') return collator.compare(a.patient.name, b.patient.name)
      if (sort === 'chart') return a.patient.chartNo.localeCompare(b.patient.chartNo)
      return (b.lastVisit ?? '').localeCompare(a.lastVisit ?? '') || b.patient.createdAt - a.patient.createdAt
    })
  }, [stats, query, sort])

  // 平板：沒有選取時自動選第一位
  useEffect(() => {
    if (isTablet && !patientId && !isNew && list && list.length > 0) navigate(`/patients/${list[0].patient.id}`, { replace: true })
  }, [isTablet, patientId, isNew, list, navigate])

  const listOnly = !patientId && !isNew

  return (
    <div className="flex h-full min-h-0">
      <section
        className={cn(
          'min-h-0 w-full flex-col md:flex md:w-[300px] md:shrink-0 md:border-r md:border-line md:bg-screen xl:w-[330px]',
          listOnly ? 'flex' : 'hidden',
        )}
      >
        <NavBar
          className="md:hidden"
          title="患者病歷"
          left={<MenuButton />}
          right={
            <LinkButton to="/patients/new" size="sm" icon="plus20White" className="-mr-0.5 pl-2">
              新增
            </LinkButton>
          }
        />
        <div className="flex min-h-0 flex-1 flex-col gap-2.5 px-4 pb-3 pt-3.5 md:px-5 md:pb-6 md:pt-[22px]">
          <div className="hidden items-center justify-between gap-2 pb-1.5 md:flex">
            <div className="flex min-w-0 flex-col gap-0.5">
              <h1 className="type-step text-ink">患者病歷</h1>
              <p className="type-caption text-ink-secondary">本機共 {stats?.length ?? 0} 位患者</p>
            </div>
            <LinkButton to="/patients/new" size="sm" icon="plus20White" className="pl-2">
              新增患者
            </LinkButton>
          </div>
          <SearchField value={query} onChange={setQuery} placeholder="搜尋姓名、病歷號或電話" className="h-[42px] w-full shrink-0" />

          {/* 手機：數量＋排序膠囊；平板：排序文字 */}
          <div className="flex items-center justify-between md:hidden">
            <p className="type-caption text-ink-secondary">
              {query.trim() ? `找到 ${list?.length ?? 0} 位患者` : `共 ${stats?.length ?? 0} 位患者`}
            </p>
            <SelectPill label="排序" value={sort} options={SORTS} onChange={setSort} />
          </div>
          <div className="relative hidden items-center gap-1 self-start md:flex">
            <span className="type-caption text-ink-secondary">排序：{SORTS.find((s) => s.value === sort)?.label}</span>
            <Icon name="chevronDown14" />
            <select
              aria-label="排序"
              value={sort}
              onChange={(e) => setSort(e.target.value as Sort)}
              className="absolute inset-0 cursor-pointer opacity-0"
            >
              {SORTS.map((s) => (
                <option key={s.value} value={s.value}>
                  {s.label}
                </option>
              ))}
            </select>
          </div>

          <ul className="-mx-4 flex min-h-0 flex-1 flex-col gap-2.5 overflow-y-auto px-4 pb-[env(safe-area-inset-bottom)] md:-mx-5 md:px-5">
            {list?.map((row) => (
              <li key={row.patient.id}>
                <PatientRow row={row} selected={row.patient.id === patientId} />
              </li>
            ))}
            {stats && stats.length === 0 && (
              <li className="flex flex-col items-center gap-1 py-12 text-center">
                <p className="type-heading text-ink-secondary">本機尚無患者資料</p>
                <p className="type-caption text-ink-muted">先新增患者，就可以開始拍攝舌相與紀錄看診</p>
                <LinkButton to="/patients/new" icon="plus20White" className="mt-3">
                  新增患者
                </LinkButton>
              </li>
            )}
            {stats && stats.length > 0 && list?.length === 0 && (
              <li className="py-10 text-center type-caption text-ink-muted">找不到符合的患者</li>
            )}
          </ul>
        </div>
      </section>

      <div className={cn('min-w-0 flex-1 flex-col', listOnly ? 'hidden md:flex' : 'flex')}>
        <Outlet />
      </div>
    </div>
  )
}

function PatientRow({ row, selected }: { row: PatientStats; selected: boolean }) {
  const { patient, lastVisit, doneCount } = row
  const countText = doneCount > 0 ? `共 ${doneCount} 次` : '初診'
  return (
    <Link
      to={`/patients/${patient.id}`}
      replace={selected}
      aria-current={selected ? 'true' : undefined}
      className={cn(
        'flex w-full items-center gap-3 rounded-xl py-2.5 pl-3 pr-2.5 md:gap-2.5 md:px-2.5 md:py-[9px]',
        selected
          ? 'border border-line bg-card md:border-[1.5px] md:border-primary-strong md:bg-primary-soft'
          : 'border border-line bg-card',
      )}
    >
      <span className="flex size-[38px] shrink-0 items-center justify-center rounded-full bg-primary-soft type-label text-primary-strong md:size-[34px] md:bg-raised md:text-ink">
        {surname(patient.name)}
      </span>
      <span className="flex min-w-0 flex-1 flex-col gap-0.5 md:gap-px">
        <span className="truncate type-heading text-ink md:type-label">{patientLabel(patient)}</span>
        <span className="truncate type-caption text-ink-secondary">
          <span className="md:hidden">{lastVisit ? `上次看診 ${formatDate(lastVisit)}` : '尚未看診'}</span>
          <span className="hidden md:inline">{lastVisit ? `上次 ${formatMonthDay(lastVisit)}` : '尚未看診'}</span>
          {' ・ '}
          {countText}
        </span>
      </span>
      <Icon name="chevronRight18Muted" className="md:hidden" />
      <Icon name="chevronRight16Muted" className="hidden md:block" />
    </Link>
  )
}

export function PatientRoute() {
  const { patientId } = useParams()
  if (!patientId) return null
  return <PatientDetail key={patientId} patientId={patientId} />
}
