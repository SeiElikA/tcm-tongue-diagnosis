import { useEffect, useId, useState, type FormEvent } from 'react'
import { Link, useLocation, useNavigate } from 'react-router'
import { Icon } from '../../components/Icon'
import { Button, Checkbox, ErrorText, Field, TextInput } from '../../components/ui'
import { useToast } from '../../components/Toast'
import { AuthError, getRememberedUsername, useAuth } from '../../lib/auth'
import { isCryptoAvailable } from '../../lib/crypto'
import { HOME_PATH } from '../../lib/paths'
import { APP_VERSION, AuthScreen } from '../../layouts/AuthScreen'

interface LoginState {
  from?: string
  username?: string
  notice?: string
}

export function LoginPage() {
  const { login } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const toast = useToast()
  const state = (location.state ?? {}) as LoginState
  const id = useId()

  const [username, setUsername] = useState(() => state.username ?? getRememberedUsername())
  const [password, setPassword] = useState('')
  // 保持登入：下次開啟直接進入、不用再登入（同時記住帳號）。共用裝置可取消勾選，關掉分頁就登出
  const [remember, setRemember] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const secure = isCryptoAvailable()

  // 重設密碼後帶回來的提示，只在進入頁面時顯示一次
  useEffect(() => {
    if (state.notice) toast(state.notice)
  }, [state.notice, toast])

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    if (!username.trim() || !password) {
      setError('請輸入帳號與密碼')
      return
    }
    setBusy(true)
    setError(null)
    try {
      await login(username, password, remember)
      navigate(state.from && state.from !== '/login' ? state.from : HOME_PATH, { replace: true })
    } catch (err) {
      setError(err instanceof AuthError ? err.message : '登入失敗，請再試一次')
      setBusy(false)
    }
  }

  return (
    <AuthScreen mobileClassName="gap-4 px-7 pt-4">
      {/* 手機：品牌區 */}
      <div className="h-14 shrink-0 md:hidden" />
      <div className="flex size-20 items-center justify-center rounded-3xl border-[1.5px] border-line-accent bg-primary-soft md:hidden">
        <Icon name="logo44" />
      </div>
      <div className="flex flex-col gap-1.5 md:hidden">
        <h1 className="type-step text-ink">中醫舌診系統</h1>
        <p className="type-body text-ink-secondary">醫師看診端・Tongue Diagnosis</p>
      </div>
      <div className="h-4 shrink-0 md:hidden" />

      {/* 平板：卡片標題 */}
      <h1 className="hidden type-step text-ink md:block">醫師登入</h1>
      <p className="hidden type-body text-ink-secondary md:block">請輸入帳號與密碼</p>

      {!secure && (
        <ErrorText>目前連線不是 HTTPS，無法使用帳號功能，請改用 HTTPS 網址開啟。</ErrorText>
      )}

      <form onSubmit={onSubmit} className="contents" noValidate>
        <Field label="帳號" htmlFor={`${id}-u`}>
          <TextInput
            id={`${id}-u`}
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            placeholder="請輸入帳號"
            autoComplete="username"
            autoCapitalize="none"
            spellCheck={false}
          />
        </Field>
        <Field label="密碼" htmlFor={`${id}-p`}>
          <TextInput
            id={`${id}-p`}
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="請輸入密碼"
            autoComplete="current-password"
            invalid={!!error}
          />
        </Field>
        {error && <ErrorText className="-mt-2">{error}</ErrorText>}

        <div className="flex w-full items-center justify-between">
          <Checkbox checked={remember} onChange={setRemember}>
            <span className="type-caption text-ink-secondary">保持登入</span>
          </Checkbox>
          <Link to="/reset-password" className="type-caption text-primary-strong">
            忘記密碼？
          </Link>
        </div>

        <Button type="submit" block loading={busy} disabled={!secure}>
          登入
        </Button>
      </form>

      <p className="flex w-full items-center justify-center gap-1">
        <span className="type-caption text-ink-secondary">還沒有帳號？</span>
        <Link to="/signup" className="type-label text-primary-strong">
          建立帳號
        </Link>
      </p>

      <div className="flex-1 md:hidden" />
      <p className="w-full text-center type-micro text-ink-muted md:hidden">
        {APP_VERSION} ・ 資料僅儲存於本機，不會上傳雲端
      </p>
    </AuthScreen>
  )
}
