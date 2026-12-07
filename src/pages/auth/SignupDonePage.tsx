import { useState } from 'react'
import { Navigate, useNavigate } from 'react-router'
import { Icon } from '../../components/Icon'
import { Button, Checkbox } from '../../components/ui'
import { useToast } from '../../components/Toast'
import { getPendingRecovery, useAuth } from '../../lib/auth'
import { HOME_PATH } from '../../lib/paths'
import { AuthScreen } from '../../layouts/AuthScreen'

export function SignupDonePage() {
  const { startSession } = useAuth()
  const navigate = useNavigate()
  const toast = useToast()
  const [pending] = useState(getPendingRecovery)
  const [saved, setSaved] = useState(false)

  if (!pending) return <Navigate to="/login" replace />

  const [first, second] = pending.code.split('-')

  async function copy() {
    try {
      await navigator.clipboard.writeText(pending!.code)
      toast('已複製復原碼')
    } catch {
      toast('無法複製，請手動抄寫', 'error')
    }
  }

  function start() {
    startSession(pending!.accountId)
    navigate(HOME_PATH, { replace: true })
  }

  return (
    <AuthScreen mobileClassName="items-center gap-3.5 px-6 pt-12" cardClassName="md:items-center">
      <div className="flex size-[72px] items-center justify-center rounded-full border-[1.5px] border-success bg-success-soft md:size-16">
        <Icon name="checkCircle36Success" className="md:hidden" />
        <Icon name="checkCircle32Success" className="hidden md:block" />
      </div>
      <h1 className="type-step text-ink">帳號已建立</h1>
      <p className="type-body text-center text-ink-secondary">{pending.name} 醫師，歡迎使用中醫舌診系統。</p>
      <div className="h-2 shrink-0 md:hidden" />

      <div className="flex w-full flex-col items-center gap-2.5 rounded-[14px] border-[1.5px] border-dashed border-line-accent bg-card p-4 md:bg-field">
        <p className="flex items-center gap-1.5">
          <Icon name="key16Blue" />
          <span className="type-label text-ink-secondary">您的復原碼</span>
        </p>
        <p
          className="whitespace-nowrap font-code text-[32px] font-semibold leading-normal tracking-[2.56px] text-ink"
          aria-label={`復原碼 ${pending.code.split('').join(' ')}`}
        >
          {first} – {second}
        </p>
        <button
          type="button"
          onClick={copy}
          className="flex items-center gap-1 rounded-[14px] bg-primary-soft px-3 py-1.5 active:brightness-110"
        >
          <Icon name="fileText14Blue" />
          <span className="type-label text-primary-strong">複製</span>
        </button>
      </div>

      <div className="flex w-full items-start gap-2 rounded-[10px] border border-orange bg-orange-soft px-3 py-2.5">
        <Icon name="alert16Orange" />
        <p className="min-w-0 flex-1 type-caption text-ink">
          此復原碼只會顯示這一次。請抄寫或拍照保存，忘記密碼時需要它；遺失則只能清除本機資料重建帳號。
        </p>
      </div>

      <div className="flex-1 md:hidden" />
      <Checkbox checked={saved} onChange={setSaved}>
        <span className="type-label text-ink">我已保存復原碼</span>
      </Checkbox>
      <Button block disabled={!saved} onClick={start}>
        開始使用
      </Button>
    </AuthScreen>
  )
}
