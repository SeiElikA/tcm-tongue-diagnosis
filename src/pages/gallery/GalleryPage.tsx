import { useMemo, useState } from 'react'
import { Link } from 'react-router'
import { Icon } from '../../components/Icon'
import { PhotoImage } from '../../components/Photo'
import { LocalNote, NavBar, SearchField, SelectPill } from '../../components/ui'
import { useGallery, type VisitRow } from '../../db/hooks'
import { useIsTablet, useToday } from '../../hooks/common'
import { useAccount } from '../../lib/auth'
import { cn } from '../../lib/cn'
import { addMonths, formatMonthDay, formatYearMonth } from '../../lib/dates'
import { MenuButton } from '../../layouts/AppShell'

type Range = '1' | '3' | '6' | '12' | 'all'

const RANGES: { value: Range; label: string }[] = [
  { value: '1', label: '近 1 個月' },
  { value: '3', label: '近 3 個月' },
  { value: '6', label: '近 6 個月' },
  { value: '12', label: '近 1 年' },
  { value: 'all', label: '全部時間' },
]

/** 舌相紀錄：依月份瀏覽每次看診的代表舌相，可搜尋與篩選 */
export function GalleryPage() {
  const account = useAccount()
  const rows = useGallery(account.id)
  const today = useToday()
  const isTablet = useIsTablet()
  const [query, setQuery] = useState('')
  const [patientId, setPatientId] = useState('all')
  const [range, setRange] = useState<Range>('3')

  const patientOptions = useMemo(() => {
    const seen = new Map<string, string>()
    rows?.forEach((r) => seen.set(r.patient.id, `${r.patient.name}（${r.patient.chartNo}）`))
    return [{ value: 'all', label: '全部患者' }, ...[...seen].map(([value, label]) => ({ value, label }))]
  }, [rows])

  const total = rows?.length ?? 0
  const groups = useMemo(() => {
    if (!rows) return undefined
    const q = query.trim().toLowerCase()
    const since = range === 'all' ? '' : addMonths(today, -Number(range))
    const filtered = rows.filter(
      (r) =>
        (patientId === 'all' || r.patient.id === patientId) &&
        (!q || r.patient.name.toLowerCase().includes(q)) &&
        (!since || r.visit.date > since),
    )
    const byMonth = new Map<string, VisitRow[]>()
    for (const r of filtered) {
      const key = r.visit.date.slice(0, 7)
      byMonth.set(key, [...(byMonth.get(key) ?? []), r])
    }
    return [...byMonth.entries()]
  }, [rows, query, patientId, range, today])

  const selectedPatientLabel = patientOptions.find((o) => o.value === patientId)?.label.replace(/（.*）$/, '')
  const patientSelect = (
    <SelectPill
      label="篩選患者"
      value={patientId}
      onChange={setPatientId}
      options={patientOptions.map((o) => (o.value === patientId ? { ...o, label: selectedPatientLabel ?? o.label } : o))}
      className={isTablet ? 'rounded-[10px] py-[9px] pl-3.5 pr-2.5' : undefined}
      textClassName={isTablet ? 'type-label text-ink' : undefined}
    />
  )
  const rangeSelect = (
    <SelectPill
      label="時間範圍"
      value={range}
      onChange={setRange}
      options={RANGES}
      className={isTablet ? 'rounded-[10px] py-[9px] pl-3.5 pr-2.5' : undefined}
      textClassName={isTablet ? 'type-label text-ink' : undefined}
    />
  )

  const body = groups && (
    <>
      {groups.map(([month, items]) => (
        <section key={month} className="flex flex-col gap-3">
          <div className={cn('flex items-center', isTablet ? 'gap-2' : 'justify-between')}>
            <h2 className={isTablet ? 'type-title text-ink' : 'type-heading text-ink'}>{formatYearMonth(`${month}-01`)}</h2>
            <span className="type-caption text-ink-muted">{items.length} 筆</span>
          </div>
          <div className="grid grid-cols-3 gap-x-3 gap-y-2.5 md:grid-cols-[repeat(auto-fill,minmax(120px,1fr))] md:gap-4">
            {items.map(({ visit, patient }) => (
              <Link
                key={visit.id}
                to={`/records/${visit.id}`}
                state={{ section: 'records', from: '/records' }}
                className="flex min-w-0 flex-col items-center gap-1.5"
              >
                <span className="relative block h-[86px] w-full overflow-hidden rounded-[10px] border border-line">
                  <PhotoImage photoId={visit.photoId} className="rounded-[10px]" />
                </span>
                <span className="w-full truncate text-center type-micro text-ink-secondary md:type-caption">
                  {patient.name} {formatMonthDay(visit.date)}
                </span>
              </Link>
            ))}
          </div>
        </section>
      ))}
      {rows && rows.length === 0 && (
        <div className="flex flex-col items-center gap-1 py-16 text-center">
          <Icon name="gallery20" size={32} />
          <p className="mt-2 type-heading text-ink-secondary">尚無舌相紀錄</p>
          <p className="type-caption text-ink-muted">完成看診後，舌相會依月份整理在這裡</p>
        </div>
      )}
      {rows && rows.length > 0 && groups.length === 0 && (
        <p className="py-12 text-center type-caption text-ink-muted">沒有符合條件的舌相，請調整搜尋或時間範圍</p>
      )}
    </>
  )

  if (isTablet) {
    return (
      <div className="flex min-h-0 flex-1 flex-col gap-[18px] overflow-y-auto px-5 pb-7 pt-[22px] xl:px-7">
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="flex min-w-0 flex-1 flex-col gap-1">
            <h1 className="type-step text-ink">舌相紀錄</h1>
            <p className="flex items-center gap-1.5">
              <Icon name="lock14Muted" />
              <span className="type-caption text-ink-secondary">共 {total} 筆看診 ・ 顯示代表舌相 ・ 僅儲存於本機</span>
            </p>
          </div>
          <SearchField value={query} onChange={setQuery} placeholder="搜尋患者姓名" className="h-10 w-[240px] max-lg:w-full max-lg:order-last" />
          {patientSelect}
          {rangeSelect}
        </div>
        {body}
      </div>
    )
  }

  return (
    <div className="flex h-full min-h-0 flex-col">
      <NavBar title="舌相紀錄" left={<MenuButton />} />
      <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto px-4 pb-3 pt-3.5">
        <SearchField value={query} onChange={setQuery} placeholder="搜尋患者姓名" className="h-10 w-full shrink-0" />
        <div className="flex gap-2 overflow-x-auto scrollbar-none">
          {patientSelect}
          {rangeSelect}
        </div>
        {body}
        <div className="min-h-2 flex-1" />
        <LocalNote className="justify-center pb-[env(safe-area-inset-bottom)]">共 {total} 筆看診舌相 ・ 僅儲存於本機</LocalNote>
      </div>
    </div>
  )
}
