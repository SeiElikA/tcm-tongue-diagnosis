import { useEffect, useRef, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { useLocation, useNavigate, useParams } from 'react-router'
import { ConfirmDialog } from '../../components/Dialog'
import { Icon } from '../../components/Icon'
import { PhotoImage } from '../../components/Photo'
import { useToast } from '../../components/Toast'
import { AutoTextArea, Button, NavBar, NavIconButton } from '../../components/ui'
import { db } from '../../db/db'
import { recordsBefore, useVisitDetail, type VisitDetail } from '../../db/hooks'
import { completeVisit, saveDiagnosisDraft } from '../../db/repo'
import type { Diagnosis, Visit } from '../../db/types'
import { useIsTablet } from '../../hooks/common'
import { cn } from '../../lib/cn'
import { formatDate } from '../../lib/dates'
import { appendPhrase, DIAGNOSIS_FIELDS, missingFields, type DiagnosisField } from '../../lib/diagnosis'
import { patientLabel, timeOf } from '../../lib/format'
import type { Section } from '../../layouts/AppShell'

/** 03 填寫診斷與藥單 */
export function DiagnosisPage() {
  const { visitId } = useParams()
  const detail = useVisitDetail(visitId)
  const navigate = useNavigate()

  if (detail === undefined) return <div className="h-dvh bg-screen" />
  if (detail === null || !detail.visit.photoId) {
    return (
      <div className="flex h-dvh flex-col items-center justify-center gap-4 bg-screen p-6 text-center">
        <p className="type-body text-ink-secondary">{detail ? '請先拍攝舌相' : '找不到這筆掛號'}</p>
        <Button
          variant="outline"
          onClick={() => navigate(detail ? `/visits/${detail.visit.id}/capture` : '/today', { replace: true })}
        >
          {detail ? '前往拍攝' : '回到今日掛號'}
        </Button>
      </div>
    )
  }
  return <DiagnosisForm key={detail.visit.id} detail={detail} />
}

function DiagnosisForm({ detail }: { detail: VisitDetail }) {
  const { visit, patient, visits } = detail
  const navigate = useNavigate()
  const location = useLocation()
  const isTablet = useIsTablet()
  const toast = useToast()
  const routeState = (location.state ?? {}) as { section?: Section; from?: string; edit?: boolean }
  const section = routeState.section ?? 'today'
  const editing = visit.status === 'done'

  // 掛號時填的主訴先帶入「看診描述」
  const [values, setValues] = useState<Diagnosis>(() => ({
    ...visit.diagnosis,
    description: visit.diagnosis.description || visit.note,
  }))
  const [errors, setErrors] = useState<Set<keyof Diagnosis>>(new Set())
  const [dirty, setDirty] = useState(false)
  const [saving, setSaving] = useState(false)
  const [dialog, setDialog] = useState<'retake' | 'discard' | null>(null)
  const fieldRefs = useRef<Partial<Record<keyof Diagnosis, HTMLTextAreaElement | null>>>({})

  const previous = recordsBefore(visits, visit)[0] as Visit | undefined
  const photo = useLiveQuery(() => (visit.photoId ? db.photos.get(visit.photoId) : undefined), [visit.photoId])

  // 草稿自動儲存（尚未完成的看診）
  const latest = useRef(values)
  latest.current = values
  useEffect(() => {
    if (editing || !dirty) return
    const t = window.setTimeout(() => void saveDiagnosisDraft(visit.id, latest.current), 500)
    return () => window.clearTimeout(t)
  }, [values, dirty, editing, visit.id])
  useEffect(
    () => () => {
      if (!editing) void saveDiagnosisDraft(visit.id, latest.current)
    },
    [editing, visit.id],
  )

  function update(key: keyof Diagnosis, value: string) {
    setValues((v) => ({ ...v, [key]: value }))
    setDirty(true)
    if (errors.has(key) && value.trim()) {
      setErrors((prev) => {
        const next = new Set(prev)
        next.delete(key)
        return next
      })
    }
  }

  async function save() {
    const missing = missingFields(values)
    if (missing.length) {
      setErrors(new Set(missing.map((f) => f.key)))
      const first = fieldRefs.current[missing[0].key]
      first?.scrollIntoView({ behavior: 'smooth', block: 'center' })
      first?.focus({ preventScroll: true })
      return
    }
    setSaving(true)
    const trimmed = Object.fromEntries(Object.entries(values).map(([k, v]) => [k, v.trim()])) as unknown as Diagnosis
    try {
      await completeVisit(visit.id, trimmed)
      if (editing && location.key !== 'default') {
        toast('看診紀錄已更新')
        navigate(-1)
      } else {
        navigate(`/records/${visit.id}`, { replace: true, state: { saved: true, section, from: routeState.from } })
      }
    } catch {
      toast('儲存失敗，請再試一次', 'error')
      setSaving(false)
    }
  }

  async function retake() {
    setDialog(null)
    if (!editing) await saveDiagnosisDraft(visit.id, values)
    navigate(`/visits/${visit.id}/capture`, { replace: true, state: location.state })
  }

  function leaveEdit() {
    setDialog(null)
    if (location.key !== 'default') navigate(-1)
    else navigate(`/records/${visit.id}`, { replace: true, state: { section } })
  }

  /** 左上返回：新紀錄 → 確認重新拍攝；編輯舊紀錄 → 有修改時確認捨棄 */
  function onBack() {
    if (!editing) setDialog('retake')
    else if (dirty) setDialog('discard')
    else leaveEdit()
  }

  const missingCount = errors.size
  const banner =
    missingCount > 0 ? (
      <div
        role="alert"
        className="flex w-full items-center gap-2 rounded-[10px] border border-danger bg-danger-soft px-3 py-2.5 md:gap-2.5 md:px-3.5"
      >
        <Icon name="alert18Danger" />
        <p className="type-caption text-ink md:type-label">尚有 {missingCount} 個必填欄位未填寫，請確認後再儲存</p>
      </div>
    ) : null

  const fields = DIAGNOSIS_FIELDS.map((field) => (
    <DiagnosisInput
      key={field.key}
      field={field}
      value={values[field.key]}
      invalid={errors.has(field.key)}
      onChange={(v) => update(field.key, v)}
      inputRef={(el) => (fieldRefs.current[field.key] = el)}
      tablet={isTablet}
    />
  ))

  const shotAt = photo ? timeOf(photo.createdAt) : ''
  const justShot = photo ? Date.now() - photo.createdAt < 10 * 60_000 : false

  const dialogs = (
    <>
      <ConfirmDialog
        open={dialog === 'retake'}
        onClose={() => setDialog(null)}
        onConfirm={retake}
        icon="camera26Blue"
        tabletIcon="camera30Blue"
        title="重新拍攝舌相？"
        lines={['已填寫的診斷內容會保留，', '只會替換本次舌相照片。']}
        confirmLabel="重新拍攝"
        confirmIcon="camera20White"
      />
      <ConfirmDialog
        open={dialog === 'discard'}
        onClose={() => setDialog(null)}
        onConfirm={leaveEdit}
        icon="alert18Danger"
        title="捨棄未儲存的修改？"
        lines={['離開後，這次的修改不會保留。']}
        cancelLabel="繼續編輯"
        confirmLabel="捨棄修改"
        danger
      />
    </>
  )

  if (isTablet) {
    return (
      <div className="flex h-dvh flex-col bg-canvas pt-[env(safe-area-inset-top)]">
        <header className="flex items-center gap-4 border-b border-line bg-screen px-6 py-3">
          <div className="flex w-[140px] shrink-0">
            {editing ? (
              <Button variant="outline" size="sm" onClick={onBack}>
                取消編輯
              </Button>
            ) : (
              <Button variant="outline" size="sm" icon="retake18" onClick={onBack}>
                返回重拍
              </Button>
            )}
          </div>
          <div className="flex min-w-0 flex-1 flex-col items-center">
            <h1 className="type-title text-ink">看診與處方箋填寫</h1>
            <p className="truncate type-caption text-ink-secondary">
              {patientLabel(patient, visit.date)}・ {formatDate(visit.date)} ・ 掛號 ID {patient.chartNo}
            </p>
          </div>
          <div className="flex w-[140px] shrink-0 justify-end">
            <Button icon="check20" onClick={save} loading={saving}>
              儲存紀錄
            </Button>
          </div>
        </header>

        <div className="flex min-h-0 flex-1 flex-col gap-5 overflow-y-auto px-6 pb-6 pt-5 lg:flex-row lg:overflow-hidden">
          <div className="grid shrink-0 grid-cols-2 gap-4 lg:flex lg:h-full lg:w-[400px] lg:flex-col">
            <div className="flex flex-col gap-2.5 rounded-2xl border border-line bg-card p-3.5">
              <div className="flex items-center gap-2">
                <p className="type-heading text-ink">本次舌相</p>
                {shotAt && (
                  <span className="rounded-xl bg-primary-soft px-2.5 py-1 type-micro text-primary-strong">
                    {justShot ? '剛拍攝' : '拍攝'} {shotAt}
                  </span>
                )}
              </div>
              <button
                type="button"
                onClick={() => setDialog('retake')}
                aria-label="重新拍攝舌相"
                className="group relative block h-[200px] w-full overflow-hidden rounded-xl lg:h-[280px]"
              >
                <PhotoImage photoId={visit.photoId} full className="rounded-xl" />
                <span className="absolute bottom-2.5 right-2.5 flex items-center gap-1.5 rounded-[20px] bg-overlay/88 px-3 py-1.5 opacity-90">
                  <Icon name="retake18" />
                  <span className="type-micro text-ink">重新拍攝</span>
                </span>
              </button>
            </div>
            <PreviousCardTablet previous={previous} />
          </div>

          <section className="flex min-h-0 min-w-0 flex-1 flex-col gap-3.5 rounded-2xl border border-line bg-card p-5 lg:h-full lg:overflow-y-auto">
            <div className="flex items-center justify-between">
              <h2 className="type-title text-ink">診斷紀錄</h2>
              <p className="type-caption text-ink-muted">* 為必填</p>
            </div>
            {banner}
            {fields}
          </section>
        </div>
        {dialogs}
      </div>
    )
  }

  return (
    <div className="flex h-dvh flex-col bg-screen pt-[env(safe-area-inset-top)]">
      <NavBar title="看診與處方箋填寫" left={<NavIconButton icon="chevronLeft24" label={editing ? '返回' : '返回重拍'} onClick={onBack} />} />
      <div className="flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto px-4 pb-4 pt-3.5">
        {banner}
        <div className="flex w-full items-center gap-3 rounded-[14px] border border-line bg-card p-3">
          <div className="flex min-w-0 flex-1 flex-col gap-1">
            <div className="flex min-w-0 items-center gap-1.5">
              <Icon name="user18Blue" />
              <p className="truncate type-heading text-ink">{patientLabel(patient, visit.date)}</p>
            </div>
            <p className="type-caption text-ink-secondary">
              本次看診 {formatDate(visit.date)} · 掛號 ID {patient.chartNo}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setDialog('retake')}
            aria-label="重新拍攝舌相"
            className="relative size-16 shrink-0 overflow-hidden rounded-[10px] border-2 border-orange"
          >
            <PhotoImage photoId={visit.photoId} className="rounded-lg" />
          </button>
        </div>

        {previous && (
          <div className="flex w-full items-center gap-3 rounded-xl border border-line bg-card py-2.5 pl-2.5 pr-3">
            <span className="relative size-14 shrink-0 overflow-hidden rounded-lg">
              <PhotoImage photoId={previous.photoId} className="rounded-lg" />
            </span>
            <div className="flex min-w-0 flex-1 flex-col gap-0.5">
              <div className="flex items-center justify-between gap-2">
                <p className="type-label text-ink-secondary">前次舌相（參考）</p>
                <p className="type-micro text-ink-muted">{formatDate(previous.date)}</p>
              </div>
              <p className="line-clamp-2 type-caption text-ink">{previous.diagnosis.tongue || '—'}</p>
              <p className="line-clamp-2 type-caption text-ink-secondary">處方：{previous.diagnosis.prescription || '—'}</p>
            </div>
          </div>
        )}

        {fields}
      </div>
      <div className="flex items-center border-t border-line bg-screen px-4 pb-[calc(6px+env(safe-area-inset-bottom))] pt-2.5">
        <Button icon="save20" className="min-w-0 flex-1" onClick={save} loading={saving}>
          儲存紀錄
        </Button>
      </div>
      {dialogs}
    </div>
  )
}

function PreviousCardTablet({ previous }: { previous?: Visit }) {
  return (
    <div className="flex flex-col gap-2.5 rounded-2xl border border-line bg-card p-3.5">
      <div className="flex items-center justify-between">
        <p className="type-heading text-ink-secondary">前次舌相（參考）</p>
        {previous && <p className="type-caption text-ink-muted">{formatDate(previous.date)}</p>}
      </div>
      {previous ? (
        <div className="flex items-start gap-3">
          <span className="relative h-28 w-[150px] shrink-0 overflow-hidden rounded-[10px]">
            <PhotoImage photoId={previous.photoId} className="rounded-[10px]" />
          </span>
          <div className="flex min-w-0 flex-1 flex-col gap-1">
            <p className="type-micro text-primary-strong">前次舌象</p>
            <p className="line-clamp-2 type-caption text-ink">{previous.diagnosis.tongue || '—'}</p>
            <p className="type-micro text-primary-strong">前次處方</p>
            <p className="line-clamp-3 type-caption text-ink">{previous.diagnosis.prescription || '—'}</p>
          </div>
        </div>
      ) : (
        <p className="py-6 text-center type-caption text-ink-muted">初診，尚無前次紀錄</p>
      )}
    </div>
  )
}

function DiagnosisInput({
  field,
  value,
  invalid,
  onChange,
  inputRef,
  tablet,
}: {
  field: DiagnosisField
  value: string
  invalid: boolean
  onChange: (value: string) => void
  inputRef: (el: HTMLTextAreaElement | null) => void
  tablet: boolean
}) {
  const id = `dx-${field.key}`
  return (
    <div className="flex w-full flex-col gap-1.5">
      <label htmlFor={id} className={cn('type-label', invalid ? 'text-danger' : 'text-ink-secondary')}>
        {field.label} *
      </label>
      <AutoTextArea
        id={id}
        ref={inputRef}
        value={value}
        invalid={invalid}
        placeholder={field.placeholder}
        onChange={(e) => onChange(e.target.value)}
        className={field.key === 'prescription' ? 'min-h-[66px]' : undefined}
      />
      {invalid && (
        <p role="alert" className="flex items-center gap-1.5 type-caption text-danger">
          <Icon name="alert14Danger" />
          {field.chips ? (tablet ? '此欄位為必填，可點選下方常用詞快速帶入' : '此欄位為必填，可點選下方常用詞帶入') : '此欄位為必填'}
        </p>
      )}
      {field.chips && (
        <div className="-mx-4 flex items-center gap-1.5 overflow-x-auto px-4 pb-0.5 scrollbar-none md:mx-0 md:px-0">
          <span className="shrink-0 type-micro text-ink-muted">常用</span>
          {field.chips.map((chip) => (
            <button
              key={chip}
              type="button"
              onClick={() => onChange(appendPhrase(value, chip))}
              className={cn(
                'flex shrink-0 items-center border border-line-accent bg-field transition-colors active:bg-primary-soft',
                tablet ? 'gap-1 rounded-[14px] px-2.5 py-[5px]' : 'gap-[3px] rounded-[13px] py-1 pl-2 pr-[9px]',
              )}
            >
              <Icon name={tablet ? 'plus12Blue' : 'plus11Blue'} />
              <span className="type-micro text-ink">{chip}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
