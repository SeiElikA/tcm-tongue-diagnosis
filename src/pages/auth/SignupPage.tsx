import { useId, useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router'
import { Icon } from '../../components/Icon'
import { Button, ErrorText, Field, NavBar, NavIconButton, TextInput } from '../../components/ui'
import { AuthError, MIN_PASSWORD_LENGTH, useAuth } from '../../lib/auth'
import { AuthScreen, BackToLogin } from '../../layouts/AuthScreen'

type Errors = Partial<Record<'name' | 'username' | 'password' | 'confirm', string>>

const USERNAME_RE = /^[a-zA-Z0-9._-]{3,32}$/

export function SignupPage() {
  const { signup } = useAuth()
  const navigate = useNavigate()
  const id = useId()
  const [name, setName] = useState('')
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [errors, setErrors] = useState<Errors>({})
  const [formError, setFormError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  function validate(): Errors {
    const e: Errors = {}
    if (!name.trim()) e.name = '請輸入醫師姓名'
    if (!username.trim()) e.username = '請設定登入帳號'
    else if (!USERNAME_RE.test(username.trim())) e.username = '帳號需為 3–32 個英文、數字或 . _ -'
    if (password.length < MIN_PASSWORD_LENGTH) e.password = `密碼至少 ${MIN_PASSWORD_LENGTH} 碼`
    if (!confirm) e.confirm = '請再次輸入密碼'
    else if (confirm !== password) e.confirm = '兩次輸入的密碼不一致'
    return e
  }

  async function onSubmit(ev: FormEvent) {
    ev.preventDefault()
    const e = validate()
    setErrors(e)
    setFormError(null)
    if (Object.keys(e).length) return
    setBusy(true)
    try {
      await signup({ name, username, password })
      navigate('/signup/done', { replace: true })
    } catch (err) {
      if (err instanceof AuthError) setErrors({ username: err.message })
      else setFormError('建立失敗，請再試一次')
      setBusy(false)
    }
  }

  const back = () => navigate('/login')

  return (
    <AuthScreen
      nav={<NavBar title="建立帳號" left={<NavIconButton icon="chevronLeft24" label="返回登入" onClick={back} />} />}
      mobileClassName="gap-3.5 px-6 pt-5"
    >
      <BackToLogin onClick={back} />
      <h1 className="type-step text-ink">建立本機醫師帳號</h1>
      <p className="type-body text-ink-secondary">帳號只建立在此裝置上，用來登入與保護本機資料。</p>
      <div className="h-1 shrink-0 md:hidden" />

      <form onSubmit={onSubmit} className="contents" noValidate>
        <Field label="醫師姓名" required error={errors.name} htmlFor={`${id}-n`}>
          <TextInput
            id={`${id}-n`}
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="例如：陳○○"
            autoComplete="name"
            invalid={!!errors.name}
          />
        </Field>
        <Field label="帳號" required error={errors.username} htmlFor={`${id}-u`}>
          <TextInput
            id={`${id}-u`}
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            placeholder="請設定登入帳號"
            autoComplete="username"
            autoCapitalize="none"
            spellCheck={false}
            invalid={!!errors.username}
          />
        </Field>
        <Field label="密碼" required error={errors.password} htmlFor={`${id}-p`}>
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
        <Field label="確認密碼" required error={errors.confirm} htmlFor={`${id}-c`}>
          <TextInput
            id={`${id}-c`}
            type="password"
            value={confirm}
            onChange={(e) => setConfirm(e.target.value)}
            placeholder="再次輸入密碼"
            autoComplete="new-password"
            invalid={!!errors.confirm}
          />
        </Field>

        <div className="flex w-full items-start gap-2 rounded-[10px] border border-line-accent bg-primary-soft px-3 py-2.5">
          <Icon name="lock16Blue" />
          <p className="min-w-0 flex-1 type-caption text-ink">建立後會顯示一組復原碼，忘記密碼時用來重設，請務必保存。</p>
        </div>

        {formError && <ErrorText>{formError}</ErrorText>}
        <div className="flex-1 md:hidden" />
        <Button type="submit" block loading={busy}>
          建立帳號
        </Button>
      </form>
    </AuthScreen>
  )
}
