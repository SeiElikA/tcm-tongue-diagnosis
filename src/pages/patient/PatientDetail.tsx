import { useMemo, useRef, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router'
import { useLiveQuery } from 'dexie-react-hooks'
import { ConfirmDialog } from '../../components/Dialog'
import { Icon } from '../../components/Icon'
import { PhotoImage, PhotoSideNav, Swipeable } from '../../components/Photo'
import { Button, NavBar, Pill, Tag } from '../../components/ui'
import { db } from '../../db/db'
import { usePatientHistory, visitOrdinal, type PatientHistory } from '../../db/hooks'
import { findOrCreateTodayVisit } from '../../db/repo'
import type { Patient, Visit } from '../../db/types'
import { useIsTablet, useToday } from '../../hooks/common'
import { useAccount } from '../../lib/auth'
import { cn } from '../../lib/cn'
import { formatDate } from '../../lib/dates'
import { maskPhone, patientLabel, STATUS_META, surname } from '../../lib/format'
import { MenuButton, type Section } from '../../layouts/AppShell'

interface Props {
  patientId: string
  /** 從今日掛號進來時的那筆掛號 */
  visit?: Visit
  section: Extract<Section, 'today' | 'patients'>
}

/** 01 患者病歷閱覽（手機整頁／平板右側詳細） */
export function PatientDetail({ patientId, visit, section }: Props) {
  const history = usePatientHistory(patientId)
  const isTablet = useIsTablet()
  const capture = useCaptureAction(patientId, section, visit)

  if (history === undefined) return null
  if (history === null) {
    return <p className="p-6 text-center type-body text-ink-secondary">找不到這位患者</p>
  }

  const props = { history, visit, section, capture }
  return (
    <>
      {isTablet ? <TabletDetail {...props} /> : <MobileDetail {...props} />}
      <ConfirmDialog
        open={!!capture.pendingDone}
        onClose={capture.cancel}
        onConfirm={capture.confirm}
        icon="camera26Blue"
        tabletIcon="camera30Blue"
        title="今天已有看診紀錄"
        lines={['重新拍攝會替換今天的舌相，', '並回到表單修改診斷內容。']}
        confirmLabel="重新拍攝"
        confirmIcon="camera20White"
      />
    </>
  )
}

/** 拍攝：沿用今天的掛號（沒有就自動補一筆）；今天已完成時先確認 */
function useCaptureAction(patientId: string, section: Props['section'], visit?: Visit) {
  const account = useAccount()
  const navigate = useNavigate()
  const location = useLocation()
  const captureState = { section, from: location.pathname }
  const [pendingDone, setPendingDone] = useState<Visit | null>(null)
  const [busy, setBusy] = useState(false)

  async function start() {
    if (busy) return
    setBusy(true)
    try {
      const target = visit ?? (await findOrCreateTodayVisit(account.id, patientId))
      if (target.status === 'done') setPendingDone(target)
      else navigate(`/visits/${target.id}/capture`, { state: captureState })
    } finally {
      setBusy(false)
    }
  }

  return {
    start,
    busy,
    pendingDone,
    cancel: () => setPendingDone(null),
    confirm: () => {
      const target = pendingDone
      setPendingDone(null)
      if (target) navigate(`/visits/${target.id}/capture`, { state: captureState })
    },
  }
}

type CaptureAction = ReturnType<typeof useCaptureAction>

interface ViewProps {
  history: PatientHistory
  visit?: Visit
  section: Props['section']
  capture: CaptureAction
}

function useHeaderInfo({ history, visit }: Pick<ViewProps, 'history' | 'visit'>) {
  const today = useToday()
  const { patient, visits, records } = history
  const doneCount = visits.filter((v) => v.status === 'done').length
  const current = visit ?? visits.find((v) => v.date === today && v.status !== 'done') ?? visits.find((v) => v.date === today)
  const firstVisit = current ? current.firstVisit && current.status !== 'done' : doneCount === 0
  return { patient, records, doneCount, current, firstVisit }
}

/* ───────────── 手機 ───────────── */

function MobileDetail({ history, visit, section, capture }: ViewProps) {
  const today = useToday()
  const { patient, records, firstVisit } = useHeaderInfo({ history, visit })
  const [index, setIndex] = useState(0)
  const shown = records[Math.min(index, records.length - 1)]
  const rest = records.slice(1)
  const recordState = { section, from: useLocation().pathname }

  return (
    <div className="flex h-full min-h-0 flex-col">
      <NavBar title="患者病歷閱覽" left={<MenuButton />} />
      <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto px-4 pb-[calc(12px+env(safe-area-inset-bottom))] pt-4">
        <PatientSearch chartNo={patient.chartNo} />

        <div className="flex items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-1.5">
            <Icon name="user20Blue" />
            <span className="truncate type-heading text-ink">{patientLabel(patient)}</span>
            {firstVisit && <Pill tone="orange">初診</Pill>}
          </div>
          <Button size="sm" icon="camera18White" onClick={capture.start} loading={capture.busy}>
            拍攝
          </Button>
        </div>

        {shown ? (
          <>
            <div className="flex flex-col gap-2.5 rounded-[14px] border border-line bg-card p-3">
              <div className="flex items-center justify-between gap-2">
                <p className="truncate type-heading text-ink">
                  {shown.date === today ? '本次舌相' : index === 0 ? '上一次舌相' : '較早舌相'}（{formatDate(shown.date)}）
                </p>
                <Tag tone="soft">{shown.date === today ? '本次' : index === 0 ? '前次' : `前 ${index + 1} 次`}</Tag>
              </div>
              <Swipeable
                onPrev={() => setIndex((i) => Math.min(i + 1, records.length - 1))}
                onNext={() => setIndex((i) => Math.max(i - 1, 0))}
              >
                <Link
                  to={`/records/${shown.id}`}
                  state={recordState}
                  className="relative block h-40 overflow-hidden rounded-[10px]"
                  aria-label={`查看 ${formatDate(shown.date)} 的看診紀錄`}
                >
                  <PhotoImage photoId={shown.photoId} full className="rounded-[10px]" />
                  <PhotoSideNav
                    direction="prev"
                    className="left-1.5"
                    disabled={index >= records.length - 1}
                    onClick={() => setIndex((i) => Math.min(i + 1, records.length - 1))}
                  />
                  <PhotoSideNav
                    direction="next"
                    className="right-1"
                    disabled={index === 0}
                    onClick={() => setIndex((i) => Math.max(i - 1, 0))}
                  />
                </Link>
              </Swipeable>
              <p className="text-center type-caption text-ink-secondary">點選查看詳細病歷</p>
            </div>

            <div className="flex min-h-[220px] flex-1 flex-col gap-2.5 rounded-[14px] border border-line bg-card p-3">
              <div className="flex items-center justify-between">
                <p className="type-heading text-ink">歷史舌相紀錄</p>
                <p className="type-caption text-ink-muted">
                  {rest.length > 3 ? `上下滑動瀏覽 ${rest.length} 張` : `${rest.length} 張`}
                </p>
              </div>
              {rest.length > 0 ? (
                <div className="min-h-0 flex-1 overflow-y-auto">
                  <div className="grid grid-cols-3 gap-x-3 gap-y-2">
                    {rest.map((r) => (
                      <Thumb key={r.id} record={r} state={recordState} />
                    ))}
                  </div>
                </div>
              ) : (
                <p className="py-2 text-center type-caption text-ink-muted">尚無更早的紀錄</p>
              )}
              {rest.length > 6 && (
                <p className="flex items-center justify-center gap-1.5 type-micro text-ink-muted">
                  <Icon name="swipeVertical16" />
                  向上滑動瀏覽更多歷史舌相（顯示 {rest.length} 張）
                </p>
              )}
            </div>
          </>
        ) : (
          <>
            <div className="flex flex-col items-center gap-3 rounded-[14px] border border-line bg-card px-3.5 pb-7 pt-9">
              <div className="flex size-[72px] items-center justify-center rounded-full bg-primary-soft">
                <Icon name="camera32Blue" />
              </div>
              <p className="type-title text-ink">尚無舌相紀錄</p>
              <p className="type-body text-center text-ink-secondary">
                <span className="block">這是此患者的第一次看診，</span>
                <span className="block">拍攝舌相後即可開始填寫診斷與藥單。</span>
              </p>
              <div className="h-1" />
              <Button icon="camera20White" onClick={capture.start} loading={capture.busy}>
                開始拍攝
              </Button>
            </div>
            <div className="flex flex-col gap-2.5 rounded-[14px] border border-line bg-card p-3.5">
              <div className="flex items-center justify-between">
                <p className="type-heading text-ink">歷史舌相紀錄</p>
                <p className="type-caption text-ink-muted">0 筆</p>
              </div>
              <p className="text-center type-caption text-ink-muted">尚無歷史資料</p>
            </div>
          </>
        )}
      </div>
    </div>
  )
}

function Thumb({ record, state, fluid }: { record: Visit; state: unknown; fluid?: boolean }) {
  return (
    <Link to={`/records/${record.id}`} state={state} className="flex min-w-0 flex-col items-center gap-1.5">
      <span className={cn('relative block h-[86px] overflow-hidden rounded-[10px] border border-line', fluid ? 'w-full' : 'w-full max-w-[102px]')}>
        <PhotoImage photoId={record.photoId} className="rounded-[10px]" />
      </span>
      <span className="type-micro text-ink-secondary">{formatDate(record.date)}</span>
    </Link>
  )
}

/** 01 頁上方的搜尋欄：平常顯示目前患者的掛號 ID，點了可以搜尋其他患者 */
function PatientSearch({ chartNo }: { chartNo: string }) {
  const account = useAccount()
  const navigate = useNavigate()
  const [focused, setFocused] = useState(false)
  const [query, setQuery] = useState('')
  const inputRef = useRef<HTMLInputElement>(null)

  const patients = useLiveQuery(
    async (): Promise<Patient[]> => (focused ? db.patients.where('accountId').equals(account.id).toArray() : []),
    [focused, account.id],
  )
  const results = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q || !patients) return []
    const digits = q.replace(/\D/g, '')
    return patients
      .filter(
        (p) =>
          p.name.toLowerCase().includes(q) ||
          p.chartNo.includes(q) ||
          (digits.length >= 3 && p.phone.replace(/\D/g, '').includes(digits)),
      )
      .slice(0, 8)
  }, [query, patients])

  return (
    <div className="relative">
      <div className="flex h-10 items-center gap-2 rounded-[10px] border border-line bg-field px-3 focus-within:border-primary-strong">
        <Icon name="search18" />
        <input
          ref={inputRef}
          type="text"
          inputMode="search"
          enterKeyHint="search"
          autoComplete="off"
          value={focused ? query : ''}
          placeholder={focused ? '搜尋姓名、掛號 ID 或電話' : `掛號 ID：${chartNo}`}
          onFocus={() => setFocused(true)}
          onBlur={() => window.setTimeout(() => {
            setFocused(false)
            setQuery('')
          }, 150)}
          onChange={(e) => setQuery(e.target.value)}
          className={cn(
            'type-body min-w-0 flex-1 bg-transparent text-ink outline-none',
            !focused && 'placeholder:text-ink',
          )}
        />
      </div>
      {focused && query.trim() && (
        <ul className="absolute inset-x-0 top-full z-20 mt-1 max-h-72 overflow-y-auto rounded-xl border border-line bg-card py-1 shadow-[0_12px_32px_rgba(0,0,0,0.45)]">
          {results.length === 0 && <li className="px-3 py-3 type-caption text-ink-muted">找不到符合的患者</li>}
          {results.map((p) => (
            <li key={p.id}>
              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => {
                  inputRef.current?.blur()
                  navigate(`/patients/${p.id}`)
                }}
                className="flex w-full items-center justify-between gap-3 px-3 py-2.5 text-left active:bg-field"
              >
                <span className="truncate type-body text-ink">{patientLabel(p)}</span>
                <span className="shrink-0 type-caption text-ink-secondary">{p.chartNo}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

/* ───────────── 平板 ───────────── */

function TabletDetail({ history, visit, section, capture }: ViewProps) {
  const today = useToday()
  const { patient, records, doneCount, current, firstVisit } = useHeaderInfo({ history, visit })
  const latest = records[0]
  const recordState = { section, from: useLocation().pathname }

  let chip = null
  let sub: string
  if (section === 'today' && current) {
    const meta = STATUS_META[current.status]
    chip = firstVisit ? <Pill tone="orange">初診</Pill> : <Pill tone={meta.tone}>{meta.label}</Pill>
    sub = `掛號 ID ${patient.chartNo} ・ ${current.time} ・ 第 ${visitOrdinal(history.visits, current)} 次看診`
  } else {
    const parts = [`出生 ${formatDate(patient.birthDate)}`]
    if (patient.phone) parts.push(`電話 ${maskPhone(patient.phone)}`)
    parts.push(doneCount > 0 ? `共 ${doneCount} 次看診` : '初診')
    sub = parts.join(' ・ ')
  }

  return (
    <div className="@container flex h-full min-h-0 flex-col gap-[18px] overflow-y-auto px-5 py-6 xl:px-7">
      <div className="flex flex-wrap items-center gap-4 rounded-2xl border border-line bg-card px-5 py-[18px]">
        <div className="flex size-14 shrink-0 items-center justify-center rounded-full border-[1.5px] border-line-accent bg-primary-soft">
          <span className="type-title text-primary-strong">{surname(patient.name)}</span>
        </div>
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <div className="flex min-w-0 flex-wrap items-center gap-2">
            <span className="type-title text-ink">{patientLabel(patient)}</span>
            {chip}
          </div>
          <p className="type-caption text-ink-secondary">{sub}</p>
        </div>
        <Button icon="camera20White" onClick={capture.start} loading={capture.busy} className="max-[560px]:w-full">
          拍攝舌相
        </Button>
      </div>

      {latest ? (
        <>
          <div className="flex flex-col gap-2.5 rounded-2xl border border-line bg-card p-3.5">
            <div className="flex items-center justify-between">
              <p className="type-heading text-ink">{latest.date === today ? '本次舌相' : '上一次舌相'}</p>
              <p className="type-caption text-ink-secondary">{formatDate(latest.date)}</p>
            </div>
            <Link
              to={`/records/${latest.id}`}
              state={recordState}
              className="relative block h-[250px] overflow-hidden rounded-xl"
              aria-label={`查看 ${formatDate(latest.date)} 的看診紀錄`}
            >
              <PhotoImage photoId={latest.photoId} full className="rounded-xl" />
            </Link>
            <Link to={`/records/${latest.id}`} state={recordState} className="flex items-center gap-0.5 self-start">
              <span className="type-label text-primary-strong">查看完整紀錄</span>
              <Icon name="chevronRight16Blue" />
            </Link>
          </div>

          <div className="flex flex-col gap-3 rounded-2xl border border-line bg-card p-3.5">
            <div className="flex items-center justify-between gap-2">
              <p className="type-heading text-ink">歷史舌相紀錄</p>
              <p className="type-caption text-ink-muted">共 {records.length} 筆 ・ 點選查看紀錄</p>
            </div>
            <div className="grid grid-cols-3 gap-2.5 @[500px]:grid-cols-6">
              {records.map((r) => (
                <Thumb key={r.id} record={r} state={recordState} fluid />
              ))}
            </div>
          </div>
        </>
      ) : (
        <div className="flex min-h-[320px] flex-1 flex-col items-center justify-center gap-3.5 rounded-2xl border border-dashed border-line bg-card p-6">
          <div className="flex size-[88px] items-center justify-center rounded-full bg-primary-soft">
            <Icon name="camera40Blue" />
          </div>
          <p className="type-step text-ink">尚無舌相紀錄</p>
          <p className="type-body text-center text-ink-secondary">
            <span className="block">這是{patient.name}的第一次看診。</span>
            <span className="block">拍攝舌相後即可開始填寫診斷與處方。</span>
          </p>
          <Button icon="camera20White" onClick={capture.start} loading={capture.busy}>
            開始拍攝
          </Button>
        </div>
      )}
    </div>
  )
}
