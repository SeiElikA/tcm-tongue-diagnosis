import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { Link, Navigate, Outlet, useLocation, useNavigate, type Location } from 'react-router'
import type { IconName } from '../assets/icons'
import { Icon } from '../components/Icon'
import { LocalNote, NavIconButton, Spinner } from '../components/ui'
import { useDayQueue } from '../db/hooks'
import { useToday } from '../hooks/common'
import { useAccount, useAuth } from '../lib/auth'
import { cn } from '../lib/cn'

export type Section = 'today' | 'patients' | 'records' | 'settings'

interface NavItem {
  section: Section
  to: string
  label: string
  icon: IconName
  activeIcon: IconName
}

export const NAV_ITEMS: NavItem[] = [
  { section: 'today', to: '/today', label: '今日掛號', icon: 'calendar20', activeIcon: 'calendar20Blue' },
  { section: 'patients', to: '/patients', label: '患者病歷', icon: 'user20', activeIcon: 'user20Blue' },
  { section: 'records', to: '/records', label: '舌相紀錄', icon: 'gallery20', activeIcon: 'gallery20Blue' },
  { section: 'settings', to: '/settings', label: '設定', icon: 'settings20', activeIcon: 'settings20Blue' },
]

export const SECTION_LABEL: Record<Section, string> = {
  today: '今日掛號',
  patients: '患者病歷',
  records: '舌相紀錄',
  settings: '設定',
}

/** 看診紀錄頁從哪個功能進來，就讓那個功能保持選取（navigate 時帶 state.section） */
export function sectionOf(location: Location): Section {
  const p = location.pathname
  if (p.startsWith('/today')) return 'today'
  if (p.startsWith('/patients')) return 'patients'
  if (p.startsWith('/settings')) return 'settings'
  const fromState = (location.state as { section?: Section } | null)?.section
  return fromState ?? 'records'
}

/* ───────────── 登入保護 ───────────── */

export function Splash() {
  return (
    <div className="flex h-dvh items-center justify-center bg-screen text-ink-muted">
      <Spinner className="size-6" />
    </div>
  )
}

export function RequireAuth({ children }: { children: ReactNode }) {
  const { account, ready } = useAuth()
  const location = useLocation()
  if (!ready) return <Splash />
  if (!account) return <Navigate to="/login" replace state={{ from: location.pathname }} />
  return <>{children}</>
}

/* ───────────── 外框 ───────────── */

const ShellContext = createContext<{ openDrawer: () => void }>({ openDrawer: () => {} })

/** 手機版 NavBar 左上的選單按鈕 */
export function MenuButton() {
  const { openDrawer } = useContext(ShellContext)
  return <NavIconButton icon="menu24" label="開啟選單" onClick={openDrawer} />
}

export function AppShell() {
  return (
    <RequireAuth>
      <ShellFrame />
    </RequireAuth>
  )
}

function ShellFrame() {
  const account = useAccount()
  const today = useToday()
  const location = useLocation()
  const queue = useDayQueue(account.id, today)
  const waiting = queue?.filter((r) => r.visit.status === 'waiting').length ?? 0
  const section = sectionOf(location)
  const [drawerOpen, setDrawerOpen] = useState(false)

  // 換頁時收起抽屜
  useEffect(() => setDrawerOpen(false), [location.pathname])

  const ctx = useMemo(() => ({ openDrawer: () => setDrawerOpen(true) }), [])

  return (
    <ShellContext.Provider value={ctx}>
      <div className="flex h-dvh flex-col bg-screen pt-[env(safe-area-inset-top)] md:flex-row md:bg-canvas">
        <Sidebar section={section} waiting={waiting} />
        <main className="flex min-h-0 min-w-0 flex-1 flex-col">
          <Outlet />
        </main>
      </div>
      <Drawer open={drawerOpen} onClose={() => setDrawerOpen(false)} section={section} waiting={waiting} />
    </ShellContext.Provider>
  )
}

function useLogout() {
  const { logout } = useAuth()
  const navigate = useNavigate()
  return () => {
    logout()
    navigate('/login', { replace: true })
  }
}

/* ───────────── 平板：常駐側邊欄（直式縮成圖示列） ───────────── */

function Sidebar({ section, waiting }: { section: Section; waiting: number }) {
  const account = useAccount()
  const logout = useLogout()
  return (
    <aside className="hidden h-full w-[76px] shrink-0 flex-col gap-1 border-r border-line bg-canvas-2 px-3 py-5 md:flex xl:w-[248px] xl:px-4">
      <div className="flex items-center justify-center gap-2.5 pb-5 xl:justify-start xl:pl-1">
        <div className="flex size-10 shrink-0 items-center justify-center rounded-xl border border-line-accent bg-primary-soft">
          <Icon name="logo22" />
        </div>
        <div className="hidden min-w-0 xl:block">
          <p className="type-heading text-ink">中醫舌診系統</p>
          <p className="type-micro text-ink-muted">醫師看診端</p>
        </div>
      </div>

      {NAV_ITEMS.map((item) => {
        const active = item.section === section
        return (
          <Link
            key={item.section}
            to={item.to}
            title={item.label}
            aria-label={item.label}
            aria-current={active ? 'page' : undefined}
            className={cn(
              'relative flex items-center justify-center gap-3 rounded-[10px] py-[11px] transition-colors xl:justify-start xl:pl-3 xl:pr-2.5',
              active ? 'bg-primary-soft' : 'hover:bg-white/[0.03]',
            )}
          >
            <Icon name={active ? item.activeIcon : item.icon} />
            <span className={cn('hidden flex-1 type-heading xl:block', active ? 'text-primary-strong' : 'text-ink')}>
              {item.label}
            </span>
            {item.section === 'today' && waiting > 0 && (
              <span className="absolute right-0.5 top-0.5 rounded-[10px] bg-primary px-1.5 py-px type-micro text-on-primary xl:static xl:px-2 xl:py-0.5">
                {waiting}
              </span>
            )}
          </Link>
        )
      })}

      <div className="flex-1" />
      <LocalNote className="hidden pb-2.5 pl-1 xl:flex" />

      <div className="flex flex-col items-center gap-2 xl:flex-row xl:gap-2.5 xl:rounded-xl xl:border xl:border-line xl:bg-card xl:py-2.5 xl:pl-2.5 xl:pr-2">
        <div className="flex size-9 shrink-0 items-center justify-center rounded-full bg-primary-soft" title={`${account.name} 醫師`}>
          <Icon name="user18Blue" />
        </div>
        <div className="hidden min-w-0 flex-1 xl:block">
          <p className="truncate type-label text-ink">{account.name} 醫師</p>
          <p className="truncate type-micro text-ink-muted">帳號：{account.username}</p>
        </div>
        <button
          type="button"
          aria-label="登出"
          title="登出"
          onClick={logout}
          className="flex size-8 shrink-0 items-center justify-center rounded-lg hover:bg-field active:bg-field"
        >
          <Icon name="logOut18" />
        </button>
      </div>
    </aside>
  )
}

/* ───────────── 手機：側邊抽屜 ───────────── */

function Drawer({
  open,
  onClose,
  section,
  waiting,
}: {
  open: boolean
  onClose: () => void
  section: Section
  waiting: number
}) {
  const account = useAccount()
  const logout = useLogout()

  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [open, onClose])

  return createPortal(
    <div className={cn('fixed inset-0 z-40 md:hidden', !open && 'pointer-events-none')} aria-hidden={!open}>
      <button
        type="button"
        aria-label="關閉選單"
        tabIndex={open ? 0 : -1}
        onClick={onClose}
        className={cn('absolute inset-0 bg-black/50 transition-opacity duration-200', open ? 'opacity-100' : 'opacity-0')}
      />
      <nav
        aria-label="主選單"
        className={cn(
          'absolute inset-y-0 left-0 flex w-[300px] max-w-[85vw] flex-col gap-1.5 border-r border-line bg-canvas-2 px-5 pb-[calc(40px+env(safe-area-inset-bottom))] pt-[calc(24px+env(safe-area-inset-top))] shadow-[8px_0_32px_rgba(0,0,0,0.5)] transition-transform duration-[240ms] ease-[cubic-bezier(0.2,0.8,0.2,1)]',
          // 關閉時多移出陰影的寬度，避免陰影露在畫面左緣
          open ? 'translate-x-0' : '-translate-x-[calc(100%+48px)]',
        )}
      >
        <div className="flex items-center gap-3">
          <div className="flex size-[52px] shrink-0 items-center justify-center rounded-full border-[1.5px] border-line-accent bg-primary-soft">
            <Icon name="user26Blue" />
          </div>
          <div className="flex min-w-0 flex-col gap-0.5">
            <p className="truncate type-title text-ink">{account.name} 醫師</p>
            <p className="truncate type-caption text-ink-secondary">帳號：{account.username}</p>
          </div>
        </div>
        <div className="h-4 shrink-0" />
        <div className="h-px shrink-0 bg-line" />
        <div className="h-2 shrink-0" />

        {NAV_ITEMS.map((item) => {
          const active = item.section === section
          return (
            <Link
              key={item.section}
              to={item.to}
              tabIndex={open ? 0 : -1}
              aria-current={active ? 'page' : undefined}
              onClick={onClose}
              className={cn('flex items-center gap-3 rounded-[10px] p-3', active && 'bg-primary-soft')}
            >
              <Icon name={active ? item.activeIcon : item.icon} />
              <span className={cn('flex-1 text-left type-heading', active ? 'text-primary-strong' : 'text-ink')}>
                {item.label}
              </span>
              {item.section === 'today' && waiting > 0 && (
                <span className="rounded-xl bg-primary px-2.5 py-1 type-micro text-on-primary">{waiting}</span>
              )}
            </Link>
          )
        })}

        <div className="min-h-px flex-1" />
        <LocalNote className="pb-2" />
        <button
          type="button"
          tabIndex={open ? 0 : -1}
          onClick={logout}
          className="flex items-center gap-3 rounded-[10px] border border-line p-3 active:bg-field"
        >
          <Icon name="logOut20Danger" />
          <span className="type-heading text-danger">登出</span>
        </button>
      </nav>
    </div>,
    document.body,
  )
}

/* ───────────── 平板頁首：麵包屑＋標題＋動作 ───────────── */

export function Breadcrumb({ items }: { items: { label: string; to?: string; state?: unknown }[] }) {
  return (
    <nav aria-label="位置" className="flex items-center gap-1">
      {items.map((item, i) => (
        <span key={`${item.label}-${i}`} className="flex items-center gap-1">
          {i > 0 && <Icon name="chevronRight12Muted" />}
          {item.to ? (
            <Link to={item.to} state={item.state} className="type-caption text-primary-strong">
              {item.label}
            </Link>
          ) : (
            <span className="type-caption text-ink-secondary">{item.label}</span>
          )}
        </span>
      ))}
    </nav>
  )
}

export function TabletHeader({
  breadcrumb,
  title,
  chips,
  actions,
}: {
  breadcrumb?: ReactNode
  title: string
  chips?: ReactNode
  actions?: ReactNode
}) {
  return (
    <div className="flex w-full flex-wrap items-center gap-3">
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        {breadcrumb}
        <div className="flex flex-wrap items-center gap-2.5">
          <h1 className="type-step text-ink">{title}</h1>
          {chips}
        </div>
      </div>
      {actions && <div className="flex items-center gap-2.5">{actions}</div>}
    </div>
  )
}

/** 平板頁首的小膠囊（radius 12、px10 py4、Micro） */
export function HeaderChip({ tone = 'blue', icon, children }: { tone?: 'blue' | 'muted' | 'outline'; icon?: IconName; children: ReactNode }) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 whitespace-nowrap rounded-xl py-1 type-micro',
        tone === 'blue' && 'bg-primary-soft px-2.5 text-primary-strong',
        tone === 'muted' && 'bg-raised px-2.5 text-ink-secondary',
        tone === 'outline' && 'border border-line bg-field pl-2 pr-2.5 text-ink-secondary',
      )}
    >
      {icon && <Icon name={icon} />}
      {children}
    </span>
  )
}
