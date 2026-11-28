import type { ReactNode } from 'react'
import { Icon } from '../components/Icon'
import { cn } from '../lib/cn'

export const APP_VERSION = 'v1.0.0'

const BRAND_GRADIENT = 'linear-gradient(137.137deg, rgb(30, 58, 90) 14.286%, rgb(11, 18, 33) 85.714%)'

/**
 * 帳號相關頁面的外框。
 * 手機：整頁（各頁自己的間距）；平板直式：置中 400 寬卡片；平板橫式：左品牌介紹＋右 520 寬表單區。
 */
export function AuthScreen({
  nav,
  mobileClassName,
  cardClassName,
  children,
}: {
  /** 手機版導覽列 */
  nav?: ReactNode
  /** 手機版內容區的間距 */
  mobileClassName: string
  cardClassName?: string
  children: ReactNode
}) {
  return (
    <div className="flex min-h-dvh bg-screen pt-[env(safe-area-inset-top)] md:pt-0">
      <aside
        className="hidden min-w-0 flex-1 flex-col items-start justify-center gap-5 pl-[72px] pr-14 pt-6 lg:flex"
        style={{ backgroundImage: BRAND_GRADIENT }}
      >
        <div className="flex size-[88px] items-center justify-center rounded-[26px] border-[1.5px] border-line-accent bg-primary-soft">
          <Icon name="logo48" />
        </div>
        <h1 className="type-display text-ink">中醫舌診系統</h1>
        <p className="type-annotation text-ink-secondary">醫師看診端・Tongue Diagnosis</p>
      </aside>

      <main className="flex min-w-0 flex-1 flex-col bg-screen md:items-center md:justify-center md:px-6 md:py-10 lg:w-[520px] lg:flex-none">
        <div className="md:hidden">{nav}</div>

        {/* 平板直式沒有左側品牌區，卡片上方放品牌列 */}
        <div className="mb-6 hidden items-center gap-3 md:flex lg:hidden">
          <div className="flex size-12 items-center justify-center rounded-[14px] border border-line-accent bg-primary-soft">
            <Icon name="logo22" />
          </div>
          <div>
            <p className="type-title text-ink">中醫舌診系統</p>
            <p className="type-caption text-ink-muted">醫師看診端・Tongue Diagnosis</p>
          </div>
        </div>

        <div
          className={cn(
            'flex flex-1 flex-col pb-[calc(12px+env(safe-area-inset-bottom))] md:w-[400px] md:flex-none md:gap-4 md:rounded-[20px] md:border md:border-line md:bg-card md:px-8 md:pb-8 md:pt-9',
            mobileClassName,
            cardClassName,
          )}
        >
          {children}
        </div>

        <p className="hidden items-center gap-1.5 pt-5 type-micro text-ink-muted md:flex">
          <Icon name="lock14Muted" />
          {APP_VERSION} ・ 資料僅儲存於本機，不會上傳雲端
        </p>
      </main>
    </div>
  )
}

/** 平板版卡片左上的「返回登入」 */
export function BackToLogin({ onClick }: { onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className="hidden items-center gap-0.5 self-start md:flex">
      <Icon name="chevronLeft16Blue" />
      <span className="type-label text-primary-strong">返回登入</span>
    </button>
  )
}
