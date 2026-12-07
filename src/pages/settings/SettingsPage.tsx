import { useEffect, useId, useRef, useState, type ReactNode } from 'react'
import type { IconName } from '../../assets/icons'
import { ConfirmDialog, Modal } from '../../components/Dialog'
import { Icon } from '../../components/Icon'
import { useToast } from '../../components/Toast'
import { Button, Field, NavBar, Spinner, TextInput } from '../../components/ui'
import { WipeDeviceDialog } from '../../components/WipeDeviceDialog'
import { useMeta, usePhotoCount } from '../../db/hooks'
import { useIsTablet } from '../../hooks/common'
import { AuthError, MIN_PASSWORD_LENGTH, useAccount, useAuth } from '../../lib/auth'
import { BackupError, downloadBlob, exportBackup, importBackup, lastBackupKey } from '../../lib/backup'
import { cn } from '../../lib/cn'
import { formatMonthDay, toDateKey } from '../../lib/dates'
import { formatBytes, getStorageUsage } from '../../lib/storage'
import { APP_VERSION } from '../../layouts/AuthScreen'
import { MenuButton } from '../../layouts/AppShell'

/** 設定：帳號、本機儲存與備份 */
export function SettingsPage() {
  const account = useAccount()
  const isTablet = useIsTablet()
  const toast = useToast()
  const photoCount = usePhotoCount(account.id)
  const lastBackup = useMeta(lastBackupKey(account.id))
  const [usage, setUsage] = useState<number | null>(null)
  const [busy, setBusy] = useState<'export' | 'import' | null>(null)
  const [dialog, setDialog] = useState<'password' | 'import' | 'wipe' | null>(null)
  const [pendingFile, setPendingFile] = useState<File | null>(null)
  const fileRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    void getStorageUsage().then(setUsage)
  }, [photoCount])

  async function onExport() {
    if (busy) return
    setBusy('export')
    try {
      const { blob, filename, counts } = await exportBackup(account)
      downloadBlob(blob, filename)
      toast(`已匯出備份：${counts.patients} 位患者、${counts.visits} 筆看診紀錄`)
    } catch {
      toast('匯出失敗，請再試一次', 'error')
    } finally {
      setBusy(null)
    }
  }

  async function onImport() {
    const file = pendingFile
    setDialog(null)
    if (!file) return
    setBusy('import')
    try {
      const counts = await importBackup(account, file)
      toast(`已匯入 ${counts.patients} 位患者、${counts.photos} 張舌相`)
    } catch (err) {
      toast(err instanceof BackupError ? err.message : '匯入失敗，請確認檔案後再試', 'error')
    } finally {
      setBusy(null)
      setPendingFile(null)
    }
  }

  const usageText = `${usage == null ? '—' : formatBytes(usage)} ・ ${photoCount ?? 0} 張`
  const backupText = typeof lastBackup === 'number' ? `上次 ${formatMonthDay(toDateKey(new Date(lastBackup)))}` : '尚未備份'
  const t = isTablet

  const content = (
    <>
      <div
        className={cn(
          'flex w-full rounded-xl border border-line-accent bg-primary-soft',
          t ? 'items-center gap-3 px-4 py-3.5' : 'items-start gap-2.5 px-3 py-2.5',
        )}
      >
        <Icon name={t ? 'lock22Blue' : 'lock20Blue'} />
        <p className={cn('min-w-0 flex-1 text-ink', t ? 'type-body' : 'type-caption')}>
          <span className={t ? 'inline' : 'block'}>所有資料與照片僅儲存在此裝置，不會上傳雲端。</span>
          <span className={t ? 'inline' : 'block'}>更換或遺失裝置前，請先匯出備份。</span>
        </p>
      </div>

      <SectionLabel>帳號</SectionLabel>
      <Group>
        <Row tablet={t} icon={t ? 'user20' : 'user18'} label="醫師" value={account.name} />
        <Row tablet={t} icon={t ? 'key20' : 'key18'} label="變更密碼" onClick={() => setDialog('password')} last />
      </Group>

      <SectionLabel>資料與儲存</SectionLabel>
      <Group>
        <Row tablet={t} icon={t ? 'hardDrive20' : 'hardDrive18'} label="儲存位置" value="本機（此裝置）" />
        <Row tablet={t} icon={t ? 'gallery20' : 'gallery18'} label="已使用空間" value={usageText} />
        <Row
          tablet={t}
          icon={t ? 'download20' : 'download18'}
          label="匯出備份"
          value={busy === 'export' ? '匯出中…' : backupText}
          onClick={onExport}
          busy={busy === 'export'}
        />
        <Row
          tablet={t}
          icon={t ? 'upload20' : 'upload18'}
          label="匯入還原"
          value={busy === 'import' ? '匯入中…' : undefined}
          onClick={() => fileRef.current?.click()}
          busy={busy === 'import'}
          last
        />
      </Group>

      <div className="h-1 shrink-0" />
      <button
        type="button"
        onClick={() => setDialog('wipe')}
        className={cn(
          'flex w-full items-center rounded-xl border border-danger bg-danger-soft text-left active:brightness-110',
          t ? 'gap-3 py-3.5 pl-4 pr-3.5' : 'gap-2.5 py-[11px] pl-3.5 pr-3',
        )}
      >
        <Icon name={t ? 'trash20Danger' : 'trash18Danger'} />
        <span className={cn('text-danger', t ? 'type-heading' : 'type-body')}>清除所有本機資料</span>
      </button>
      <p className={cn('type-micro text-ink-muted', t ? '' : 'text-center')}>中醫舌診系統 {APP_VERSION}</p>

      <input
        ref={fileRef}
        type="file"
        accept=".zip,application/zip"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0]
          e.target.value = ''
          if (file) {
            setPendingFile(file)
            setDialog('import')
          }
        }}
      />
      <ChangePasswordDialog open={dialog === 'password'} onClose={() => setDialog(null)} />
      <ConfirmDialog
        open={dialog === 'import'}
        onClose={() => {
          setDialog(null)
          setPendingFile(null)
        }}
        onConfirm={onImport}
        icon="upload18"
        tabletIcon="upload20"
        title="匯入備份？"
        lines={['備份中的患者與紀錄會合併到目前帳號，', '相同的資料以備份內容為準。']}
        confirmLabel="匯入"
      />
      <WipeDeviceDialog open={dialog === 'wipe'} onClose={() => setDialog(null)} />
    </>
  )

  if (isTablet) {
    return (
      <div className="flex min-h-0 flex-1 flex-col gap-[18px] overflow-y-auto px-5 pb-7 pt-[22px] xl:px-7">
        <h1 className="type-step text-ink">設定</h1>
        <div className="flex w-full max-w-[620px] flex-col gap-3">{content}</div>
      </div>
    )
  }

  return (
    <div className="flex h-full min-h-0 flex-col">
      <NavBar title="設定" left={<MenuButton />} />
      <div className="flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto px-4 pb-[calc(12px+env(safe-area-inset-bottom))] pt-3.5">
        {content}
      </div>
    </div>
  )
}

function SectionLabel({ children }: { children: ReactNode }) {
  return <p className="type-label text-ink-secondary">{children}</p>
}

function Group({ children }: { children: ReactNode }) {
  return <div className="flex w-full flex-col overflow-hidden rounded-xl border border-line bg-card">{children}</div>
}

function Row({
  tablet,
  icon,
  label,
  value,
  onClick,
  last,
  busy,
}: {
  tablet: boolean
  icon: IconName
  label: string
  value?: string
  onClick?: () => void
  last?: boolean
  busy?: boolean
}) {
  const inner = (
    <>
      <Icon name={icon} />
      <span className={cn('min-w-0 flex-1 text-left text-ink', tablet ? 'type-heading' : 'type-body')}>{label}</span>
      {value && <span className={cn('shrink-0 whitespace-nowrap text-ink-secondary', tablet ? 'type-label' : 'type-caption')}>{value}</span>}
      {onClick && (busy ? <Spinner className="size-4 text-ink-muted" /> : <Icon name={tablet ? 'chevronRight18Muted' : 'chevronRight16Muted'} />)}
    </>
  )
  const cls = cn(
    'flex w-full items-center',
    tablet ? 'gap-3 py-3.5 pl-4 pr-3.5' : 'gap-2.5 py-[11px] pl-3.5 pr-3',
    !last && 'border-b border-line',
  )
  return onClick ? (
    <button type="button" onClick={onClick} disabled={busy} className={cn(cls, 'active:bg-field')}>
      {inner}
    </button>
  ) : (
    <div className={cls}>{inner}</div>
  )
}

function ChangePasswordDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { changePassword } = useAuth()
  const toast = useToast()
  const id = useId()
  const [current, setCurrent] = useState('')
  const [next, setNext] = useState('')
  const [confirm, setConfirm] = useState('')
  const [errors, setErrors] = useState<Partial<Record<'current' | 'next' | 'confirm', string>>>({})
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    if (!open) {
      setCurrent('')
      setNext('')
      setConfirm('')
      setErrors({})
      setBusy(false)
    }
  }, [open])

  async function submit() {
    const e: typeof errors = {}
    if (!current) e.current = '請輸入目前密碼'
    if (next.length < MIN_PASSWORD_LENGTH) e.next = `密碼至少 ${MIN_PASSWORD_LENGTH} 碼`
    if (!confirm) e.confirm = '請再次輸入新密碼'
    else if (confirm !== next) e.confirm = '兩次輸入的密碼不一致'
    setErrors(e)
    if (Object.keys(e).length) return
    setBusy(true)
    try {
      await changePassword(current, next)
      toast('密碼已更新')
      onClose()
    } catch (err) {
      setErrors({ current: err instanceof AuthError ? err.message : '更新失敗，請再試一次' })
      setBusy(false)
    }
  }

  return (
    <Modal open={open} onClose={onClose} labelledBy={`${id}-title`} className="max-w-[400px]">
      <form
        className="flex flex-col gap-4 px-6 pb-6 pt-7"
        onSubmit={(e) => {
          e.preventDefault()
          void submit()
        }}
        noValidate
      >
        <h2 id={`${id}-title`} className="type-title text-ink md:type-step">
          變更密碼
        </h2>
        <Field label="目前密碼" required error={errors.current} htmlFor={`${id}-c`}>
          <TextInput id={`${id}-c`} type="password" value={current} onChange={(e) => setCurrent(e.target.value)} autoComplete="current-password" invalid={!!errors.current} data-autofocus />
        </Field>
        <Field label="新密碼" required error={errors.next} htmlFor={`${id}-n`}>
          <TextInput id={`${id}-n`} type="password" value={next} onChange={(e) => setNext(e.target.value)} placeholder={`至少 ${MIN_PASSWORD_LENGTH} 碼`} autoComplete="new-password" invalid={!!errors.next} />
        </Field>
        <Field label="確認新密碼" required error={errors.confirm} htmlFor={`${id}-r`}>
          <TextInput id={`${id}-r`} type="password" value={confirm} onChange={(e) => setConfirm(e.target.value)} placeholder="再次輸入新密碼" autoComplete="new-password" invalid={!!errors.confirm} />
        </Field>
        <div className="flex gap-2.5 pt-1">
          <Button variant="outline" className="flex-1" onClick={onClose}>
            取消
          </Button>
          <Button type="submit" className="flex-1" loading={busy}>
            更新密碼
          </Button>
        </div>
      </form>
    </Modal>
  )
}
