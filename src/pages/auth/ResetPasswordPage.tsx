import { useId, useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router'
import { Icon } from '../../components/Icon'
import { Button, Field, NavBar, NavIconButton, TextInput } from '../../components/ui'
import { WipeDeviceDialog } from '../../components/WipeDeviceDialog'
import { AuthError, MIN_PASSWORD_LENGTH, useAuth } from '../../lib/auth'
import { normalizeRecoveryCode } from '../../lib/crypto'
import { AuthScreen, BackToLogin } from '../../layouts/AuthScreen'

type Errors = Partial<Record<'code' | 'password' | 'confirm', string>>

/** 輸入時自動轉大寫並補上連字號：XXXX-XXXX */
function formatCode(input: string): string {
  const raw = normalizeRecoveryCode(input).slice(0, 8)
  return raw.length > 4 ? `${raw.slice(0, 4)}-${raw.slice(4)}` : raw
}

export function ResetPasswordPage() {
  const { resetPassword } = useAuth()
  const navigate = useNavigate()
  const id = useId()
  const [code, setCode] = useState('')
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [errors, setErrors] = useState<Errors>({})
  const [busy, setBusy] = useState(false)
  const [wipeOpen, setWipeOpen] = useState(false)

  async function onSubmit(ev: FormEvent) {
    ev.preventDefault()
    const e: Errors = {}
    if (normalizeRecoveryCode(code).length !== 8) e.code = '請輸入 8 碼復原碼'
    if (password.length < MIN_PASSWORD_LENGTH) e.password = `密碼至少 ${MIN_PASSWORD_LENGTH} 碼`
    if (!confirm) e.confirm = '請再次輸入新密碼'
    else if (confirm !== password) e.confirm = '兩次輸入的密碼不一致'
    setErrors(e)
    if (Object.keys(e).length) return
    setBusy(true)
    try {
      const account = await resetPassword(code, password)
      navigate('/login', {
        replace: true,
        state: { username: account.username, notice: '密碼已重設，請用新密碼登入' },
      })
    } catch (err) {
      setErrors({ code: err instanceof AuthError ? err.message : '重設失敗，請再試一次' })
      setBusy(false)
    }
  }

  const back = () => navigate('/login')

  return (
    <AuthScreen
      nav={<NavBar title="重設密碼" left={<NavIconButton icon="chevronLeft24" label="返回登入" onClick={back} />} />}
      mobileClassName="gap-3.5 px-6 pt-3.5"
    >
      <BackToLogin onClick={back} />
      <div className="h-3 shrink-0 md:hidden" />
      <div className="flex size-16 items-center justify-center rounded-full bg-primary-soft md:hidden">
        <Icon name="key28Blue" />
      </div>
      <h1 className="type-step text-ink">重設本機密碼</h1>
      <p className="type-body text-ink-secondary">
        <span className="block md:inline">資料只儲存在此裝置，無法透過網路找回密碼。</span>
        <span className="block md:inline">請輸入建立帳號時取得的 8 碼復原碼。</span>
      </p>
      <div className="h-1 shrink-0 md:hidden" />

      <form onSubmit={onSubmit} className="contents" noValidate>
        <Field label="復原碼" required error={errors.code} htmlFor={`${id}-c`}>
          <TextInput
            id={`${id}-c`}
            value={code}
            onChange={(e) => setCode(formatCode(e.target.value))}
            placeholder="XXXX-XXXX"
            autoComplete="off"
            autoCapitalize="characters"
            spellCheck={false}
            className="font-code tracking-wider"
            invalid={!!errors.code}
          />
        </Field>
        <Field label="新密碼" required error={errors.password} htmlFor={`${id}-p`}>
          <TextInput
            id={`${id}-p`}
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder={`至少 ${MIN_PASSWORD_LENGTH} 碼`}
            autoComplete="new-password"
            invalid={!!errors.password}
          />
        </Field>
        <Field label="確認新密碼" required error={errors.confirm} htmlFor={`${id}-r`}>
          <TextInput
            id={`${id}-r`}
            type="password"
            value={confirm}
            onChange={(e) => setConfirm(e.target.value)}
            placeholder="再次輸入新密碼"
            autoComplete="new-password"
            invalid={!!errors.confirm}
          />
        </Field>
        <Button type="submit" block loading={busy}>
          重設密碼
        </Button>
      </form>

      <div className="flex-1 md:hidden" />
      <div className="flex w-full items-start gap-2">
        <Icon name="info16Muted" />
        <p className="min-w-0 flex-1 type-caption text-ink-muted">
          若遺失復原碼，只能清除本機資料後重新建立帳號。
          <button type="button" onClick={() => setWipeOpen(true)} className="ml-1 text-primary-strong underline-offset-2 hover:underline">
            清除本機資料
          </button>
        </p>
      </div>
      <WipeDeviceDialog open={wipeOpen} onClose={() => setWipeOpen(false)} />
    </AuthScreen>
  )
}
