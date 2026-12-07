import { useId, useState, type ReactNode } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { useLocation, useNavigate } from 'react-router'
import { PickerField } from '../../components/DateTimeField'
import { Modal } from '../../components/Dialog'
import { Icon } from '../../components/Icon'
import { useToast } from '../../components/Toast'
import { Button, ErrorText, Field, NavBar, NavIconButton, TextInput } from '../../components/ui'
import { createPatient, peekNextChartNo } from '../../db/repo'
import type { Gender } from '../../db/types'
import { useIsTablet, useToday } from '../../hooks/common'
import { useAccount } from '../../lib/auth'
import { cn } from '../../lib/cn'
import { ageOn, formatDate } from '../../lib/dates'

type Errors = Partial<Record<'name' | 'gender' | 'birthDate' | 'form', string>>

/** 新增患者：手機整頁、平板置中視窗（不離開清單） */
export function NewPatientPage() {
  const isTablet = useIsTablet()
  const navigate = useNavigate()
  const location = useLocation()
  const close = () => (location.key !== 'default' ? navigate(-1) : navigate('/patients', { replace: true }))

  const form = <NewPatientForm onClose={close} tablet={isTablet} />

  if (isTablet) {
    return (
      <Modal open onClose={close} className="max-w-[640px]" labelledBy="new-patient-title">
        {form}
      </Modal>
    )
  }
  return (
    <div className="flex h-full min-h-0 flex-col">
      <NavBar title="新增患者" left={<NavIconButton icon="x24" label="關閉" onClick={close} />} />
      {form}
    </div>
  )
}

function NewPatientForm({ onClose, tablet }: { onClose: () => void; tablet: boolean }) {
  const account = useAccount()
  const today = useToday()
  const navigate = useNavigate()
  const toast = useToast()
  const id = useId()

  const [name, setName] = useState('')
  const [gender, setGender] = useState<Gender | null>(null)
  const [birthDate, setBirthDate] = useState('')
  const [phone, setPhone] = useState('')
  const [errors, setErrors] = useState<Errors>({})
  const [busy, setBusy] = useState(false)

  const nextChartNo = useLiveQuery(() => peekNextChartNo(account.id), [account.id])

  /** 平板兩欄時欄位平分寬度；手機單欄不需要 */
  const col = tablet ? 'flex-1' : undefined

  async function submit() {
    const e: Errors = {}
    if (!name.trim()) e.name = '請輸入患者姓名'
    if (!gender) e.gender = '請選擇性別'
    if (!birthDate) e.birthDate = '請選擇出生日期'
    else if (birthDate > today) e.birthDate = '出生日期不能晚於今天'
    setErrors(e)
    if (Object.keys(e).length) return
    setBusy(true)
    try {
      const patient = await createPatient(account.id, { name, gender: gender!, birthDate, phone })
      toast(`已新增患者，病歷號 ${patient.chartNo}`)
      navigate(`/patients/${patient.id}`, { replace: true })
    } catch {
      setErrors({ form: '新增失敗，請再試一次' })
      setBusy(false)
    }
  }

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

  const fields = (
    <>
      <TwoCol tablet={tablet}>
        <Field label="姓名" required error={errors.name} htmlFor={`${id}-n`} className={col}>
          <TextInput
            id={`${id}-n`}
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="請輸入患者姓名"
            autoComplete="off"
            invalid={!!errors.name}
            data-autofocus
          />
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
          <TextInput
            id={`${id}-p`}
            type="tel"
            inputMode="tel"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="選填"
            autoComplete="off"
          />
        </Field>
      </TwoCol>
    </>
  )

  const chartNote = `病歷號將自動產生：${nextChartNo ?? '—'}`

  if (tablet) {
    return (
      <div className="flex flex-col gap-4 px-7 py-6">
        <div className="flex items-center justify-between">
          <h2 id="new-patient-title" className="type-step text-ink">
            新增患者
          </h2>
          <button type="button" aria-label="關閉" onClick={onClose} className="flex size-9 items-center justify-center rounded-full bg-field">
            <Icon name="x18" />
          </button>
        </div>
        {fields}
        {errors.form && <ErrorText>{errors.form}</ErrorText>}
        <div className="flex items-center gap-2.5 pt-1">
          <p className="min-w-0 flex-1 type-caption text-ink-muted">{chartNote}</p>
          <Button variant="outline" onClick={onClose}>
            取消
          </Button>
          <Button icon="check20" onClick={submit} loading={busy}>
            建立病歷
          </Button>
        </div>
      </div>
    )
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto px-4 pb-[calc(12px+env(safe-area-inset-bottom))] pt-3">
      {fields}
      <p className="type-caption text-ink-muted">{chartNote}</p>
      {errors.form && <ErrorText>{errors.form}</ErrorText>}
      <div className="min-h-2 flex-1" />
      <Button icon="check20" block onClick={submit} loading={busy}>
        建立病歷
      </Button>
    </div>
  )
}

function TwoCol({ tablet, children }: { tablet: boolean; children: ReactNode }) {
  return tablet ? <div className="flex w-full gap-4">{children}</div> : <>{children}</>
}
