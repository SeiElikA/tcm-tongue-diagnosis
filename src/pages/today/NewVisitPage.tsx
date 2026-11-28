import { useId, useMemo, useState, type ReactNode } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { useLocation, useNavigate } from 'react-router'
import { PickerField } from '../../components/DateTimeField'
import { Modal } from '../../components/Dialog'
import { Icon } from '../../components/Icon'
import { useToast } from '../../components/Toast'
import { Button, ErrorText, Field, NavBar, NavIconButton, SearchField, Segmented, TextInput } from '../../components/ui'
import { usePatientsWithStats, type PatientStats } from '../../db/hooks'
import { DuplicateVisitError, peekNextChartNo, registerExistingPatient, registerNewPatient } from '../../db/repo'
import type { Gender } from '../../db/types'
import { useIsTablet, useToday } from '../../hooks/common'
import { useAccount } from '../../lib/auth'
import { cn } from '../../lib/cn'
import { ageOn, formatDate, formatDateWeekday, nowTime } from '../../lib/dates'
import { maskPhone, patientLabel, surname } from '../../lib/format'

type Mode = 'new' | 'existing'
type Errors = Partial<Record<'name' | 'gender' | 'birthDate' | 'date' | 'time' | 'patient' | 'form', string>>

/** 新增掛號：手機整頁、平板置中視窗（不離開名單） */
export function NewVisitPage() {
  const isTablet = useIsTablet()
  const navigate = useNavigate()
  const location = useLocation()
  const close = () => (location.key !== 'default' ? navigate(-1) : navigate('/today', { replace: true }))

  const form = <NewVisitForm onClose={close} tablet={isTablet} />

  if (isTablet) {
    return (
      <Modal open onClose={close} className="max-w-[640px]" labelledBy="new-visit-title">
        {form}
      </Modal>
    )
  }
  return (
    <div className="flex h-full min-h-0 flex-col">
      <NavBar title="新增掛號" left={<NavIconButton icon="x24" label="關閉" onClick={close} />} />
      {form}
    </div>
  )
}

function NewVisitForm({ onClose, tablet }: { onClose: () => void; tablet: boolean }) {
  const account = useAccount()
  const today = useToday()
  const navigate = useNavigate()
  const toast = useToast()
  const id = useId()

  const [mode, setMode] = useState<Mode>('new')
  const [name, setName] = useState('')
  const [gender, setGender] = useState<Gender | null>(null)
  const [birthDate, setBirthDate] = useState('')
  const [phone, setPhone] = useState('')
  const [note, setNote] = useState('')
  const [date, setDate] = useState(today)
  const [time, setTime] = useState(() => nowTime())
  const [query, setQuery] = useState('')
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [errors, setErrors] = useState<Errors>({})
  const [busy, setBusy] = useState(false)

  const nextChartNo = useLiveQuery(() => peekNextChartNo(account.id), [account.id])
  const patients = usePatientsWithStats(account.id)

  const results = useMemo(() => {
    if (!patients) return []
    const q = query.trim().toLowerCase()
    const digits = q.replace(/\D/g, '')
    const list = q
      ? patients.filter(
          ({ patient: p }) =>
            p.name.toLowerCase().includes(q) ||
            p.chartNo.includes(q) ||
            (digits.length >= 3 && p.phone.replace(/\D/g, '').includes(digits)),
        )
      : patients
    return [...list].sort((a, b) => (b.lastVisit ?? '').localeCompare(a.lastVisit ?? '') || a.patient.name.localeCompare(b.patient.name))
  }, [patients, query])

  /** 平板兩欄時欄位平分寬度；手機單欄不需要 */
  const col = tablet ? 'flex-1' : undefined
  const dateDisplay = date === today ? `${formatDate(date)}（今天）` : formatDateWeekday(date)

  function finish(visitId: string, visitDate: string) {
    if (visitDate === today) {
      toast('已加入今日掛號')
      navigate(tablet ? `/today/${visitId}` : '/today', { replace: true })
    } else {
      toast(`已新增 ${formatDate(visitDate)} 的掛號`)
      navigate('/today', { replace: true })
    }
  }

  async function submit() {
    const e: Errors = {}
    if (!date) e.date = '請選擇看診日期'
    if (!time) e.time = '請選擇時段'
    if (mode === 'new') {
      if (!name.trim()) e.name = '請輸入患者姓名'
      if (!gender) e.gender = '請選擇性別'
      if (!birthDate) e.birthDate = '請選擇出生日期'
      else if (birthDate > today) e.birthDate = '出生日期不能晚於今天'
    } else if (!selectedId) {
      e.patient = '請先選取一位患者'
    }
    setErrors(e)
    if (Object.keys(e).length) return
    setBusy(true)
    try {
      const visitInput = { date, time, note }
      if (mode === 'new') {
        const { visit } = await registerNewPatient(account.id, { name, gender: gender!, birthDate, phone }, visitInput)
        finish(visit.id, visit.date)
      } else {
        const visit = await registerExistingPatient(account.id, selectedId!, visitInput)
        finish(visit.id, visit.date)
      }
    } catch (err) {
      setErrors({ form: err instanceof DuplicateVisitError ? '此患者在這一天已經掛號' : '新增失敗，請再試一次' })
      setBusy(false)
    }
  }

  const visitRow = (
    <div className="flex w-full gap-2.5 md:gap-4">
      <Field label="看診日期" error={errors.date} htmlFor={`${id}-d`} className="flex-1">
        <PickerField id={`${id}-d`} type="date" value={date} display={dateDisplay} placeholder="選擇日期" onChange={setDate} min={today} invalid={!!errors.date} />
      </Field>
      <Field label="時段" error={errors.time} htmlFor={`${id}-t`} className="w-[110px] shrink-0 md:w-auto md:flex-1">
        <PickerField id={`${id}-t`} type="time" value={time} display={time} placeholder="選擇時段" onChange={setTime} invalid={!!errors.time} />
      </Field>
    </div>
  )

  const segmented = (
    <Segmented
      value={mode}
      onChange={(m) => {
        setMode(m)
        setErrors({})
      }}
      options={[
        { value: 'new', label: '新患者' },
        { value: 'existing', label: '既有患者' },
      ]}
    />
  )

  const genderField = (
    <Field label="性別" required error={errors.gender} className={col}>
      <div className="flex w-full gap-2.5" role="radiogroup" aria-label="性別">
        {(['M', 'F'] as const).map((g) => {
          const active = gender === g
          return (
            <button
              key={g}
              type="button"
              role="radio"
              aria-checked={active}
              onClick={() => setGender(g)}
              className={cn(
                'flex-1 rounded-lg py-[9px] type-body transition-colors',
                active
                  ? 'border-[1.5px] border-primary-strong bg-primary-soft text-primary-strong'
                  : cn('border bg-field text-ink', errors.gender ? 'border-danger' : 'border-line'),
              )}
            >
              {g === 'M' ? '男' : '女'}
            </button>
          )
        })}
      </div>
    </Field>
  )

  const newPatientFields = (
    <>
      <TwoCol tablet={tablet}>
        <Field label="姓名" required error={errors.name} htmlFor={`${id}-n`} className={col}>
          <TextInput id={`${id}-n`} value={name} onChange={(e) => setName(e.target.value)} placeholder="請輸入患者姓名" autoComplete="off" invalid={!!errors.name} />
        </Field>
        {genderField}
      </TwoCol>
      <TwoCol tablet={tablet}>
        <Field label="出生日期" required error={errors.birthDate} htmlFor={`${id}-b`} className={col}>
          <PickerField
            id={`${id}-b`}
            type="date"
            value={birthDate}
            display={birthDate ? `${formatDate(birthDate)}（${ageOn(birthDate, today)} 歲）` : ''}
            placeholder="請選擇出生日期"
            onChange={setBirthDate}
            max={today}
            invalid={!!errors.birthDate}
          />
        </Field>
        <Field label="聯絡電話" htmlFor={`${id}-p`} className={col}>
          <TextInput id={`${id}-p`} type="tel" inputMode="tel" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="選填" autoComplete="off" />
        </Field>
      </TwoCol>
      {visitRow}
      {!tablet && <p className="type-caption text-ink-muted">掛號 ID 將自動產生：{nextChartNo ?? '—'}</p>}
      <Field label="備註" htmlFor={`${id}-r`}>
        <TextInput id={`${id}-r`} value={note} onChange={(e) => setNote(e.target.value)} placeholder="主訴、過敏史等（選填）" autoComplete="off" />
      </Field>
    </>
  )

  const existingFields = (
    <>
      <SearchField
        value={query}
        onChange={setQuery}
        placeholder="搜尋姓名、掛號 ID 或電話"
        className="h-[42px] w-full shrink-0"
      />
      <p className="type-caption text-ink-muted">
        {query.trim() ? `找到 ${results.length} 位患者` : `本機共 ${patients?.length ?? 0} 位患者`}
      </p>
      <ul className={cn('flex min-h-0 flex-col gap-3 overflow-y-auto md:gap-2.5', tablet ? 'max-h-[236px]' : 'flex-1')}>
        {results.map((row) => (
          <li key={row.patient.id}>
            <PatientChoice row={row} selected={selectedId === row.patient.id} onSelect={() => setSelectedId(row.patient.id)} tablet={tablet} />
          </li>
        ))}
        {patients && results.length === 0 && (
          <li className="py-6 text-center type-caption text-ink-muted">{patients.length ? '找不到符合的患者' : '本機尚無患者資料，請改用「新患者」'}</li>
        )}
      </ul>
      {errors.patient && <ErrorText>{errors.patient}</ErrorText>}
      {visitRow}
    </>
  )

  const submitLabel = mode === 'new' ? '完成掛號' : '加入今日掛號'
  const submitIcon = mode === 'new' ? 'check20' : 'plus20White'

  if (tablet) {
    return (
      <div className="flex flex-col gap-4 px-7 py-6">
        <div className="flex items-center justify-between">
          <h2 id="new-visit-title" className="type-step text-ink">
            新增掛號
          </h2>
          <button type="button" aria-label="關閉" onClick={onClose} className="flex size-9 items-center justify-center rounded-full bg-field">
            <Icon name="x18" />
          </button>
        </div>
        {segmented}
        {mode === 'new' ? newPatientFields : existingFields}
        {errors.form && <ErrorText>{errors.form}</ErrorText>}
        <div className="flex items-center gap-2.5 pt-1">
          <p className="min-w-0 flex-1 type-caption text-ink-muted">
            {mode === 'new' ? `掛號 ID 將自動產生：${nextChartNo ?? '—'}` : '選取患者後，會以原病歷加入今日掛號'}
          </p>
          <Button variant="outline" onClick={onClose}>
            取消
          </Button>
          <Button icon={submitIcon} onClick={submit} loading={busy} disabled={mode === 'existing' && !selectedId}>
            {submitLabel}
          </Button>
        </div>
      </div>
    )
  }

  return (
    <div
      className={cn(
        'flex min-h-0 flex-1 flex-col overflow-y-auto px-4 pb-[calc(12px+env(safe-area-inset-bottom))]',
        mode === 'new' ? 'gap-2 pt-3' : 'gap-3 pt-3.5',
      )}
    >
      {segmented}
      {mode === 'new' ? newPatientFields : existingFields}
      {errors.form && <ErrorText>{errors.form}</ErrorText>}
      <div className="min-h-2 flex-1" />
      <Button icon={submitIcon} block onClick={submit} loading={busy} disabled={mode === 'existing' && !selectedId}>
        {submitLabel}
      </Button>
    </div>
  )
}

function TwoCol({ tablet, children }: { tablet: boolean; children: ReactNode }) {
  return tablet ? <div className="flex w-full gap-4">{children}</div> : <>{children}</>
}

function PatientChoice({
  row,
  selected,
  onSelect,
  tablet,
}: {
  row: PatientStats
  selected: boolean
  onSelect: () => void
  tablet: boolean
}) {
  const { patient, lastVisit } = row
  const parts: string[] = []
  if (patient.phone) parts.push(`電話 ${maskPhone(patient.phone)}`)
  parts.push(lastVisit ? `上次看診 ${formatDate(lastVisit)}` : '尚無看診紀錄')
  return (
    <button
      type="button"
      role="radio"
      aria-checked={selected}
      onClick={onSelect}
      className={cn(
        'flex w-full items-center gap-3 rounded-xl text-left transition-colors',
        tablet ? 'px-3 py-2.5' : 'p-3',
        selected
          ? 'border-[1.5px] border-primary-strong bg-primary-soft'
          : cn('border border-line', tablet ? 'bg-field' : 'bg-card'),
      )}
    >
      <span
        className={cn(
          'flex shrink-0 items-center justify-center rounded-full bg-raised type-label text-ink',
          tablet ? 'size-9' : 'size-[38px]',
        )}
      >
        {surname(patient.name)}
      </span>
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className={cn('truncate text-ink', tablet ? 'type-label' : 'type-heading')}>{patientLabel(patient)}</span>
        <span className="truncate type-caption text-ink-secondary">{parts.join(' ・ ')}</span>
      </span>
      {selected ? (
        <span className="flex size-[22px] shrink-0 items-center justify-center rounded-full bg-primary">
          <Icon name="check14White" />
        </span>
      ) : (
        <span className="size-[22px] shrink-0 rounded-full border-[1.5px] border-line-accent" />
      )}
    </button>
  )
}
