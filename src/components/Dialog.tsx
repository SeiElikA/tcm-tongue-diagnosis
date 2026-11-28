import { useEffect, useId, useRef, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import type { IconName } from '../assets/icons'
import { cn } from '../lib/cn'
import { Icon } from './Icon'
import { Button } from './ui'

/** 置中視窗 + 遮罩（bg/scrim 60%），Esc 或點遮罩關閉 */
export function Modal({
  open,
  onClose,
  labelledBy,
  className,
  children,
  dismissible = true,
}: {
  open: boolean
  onClose: () => void
  labelledBy?: string
  className?: string
  children: ReactNode
  dismissible?: boolean
}) {
  const panelRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    const previous = document.activeElement as HTMLElement | null
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && dismissible) onClose()
    }
    document.addEventListener('keydown', onKey)
    const overflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    requestAnimationFrame(() => {
      const target = panelRef.current?.querySelector<HTMLElement>('[data-autofocus]') ?? panelRef.current
      target?.focus()
    })
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = overflow
      previous?.focus?.()
    }
  }, [open, onClose, dismissible])

  if (!open) return null
  return createPortal(
    <div className="fixed inset-0 z-50 flex items-center justify-center p-8 md:p-10">
      <div
        aria-hidden
        className="absolute inset-0 animate-fade-in bg-device/60"
        onClick={dismissible ? onClose : undefined}
      />
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={labelledBy}
        tabIndex={-1}
        className={cn(
          'relative max-h-full w-full animate-sheet-in overflow-y-auto rounded-[20px] border border-line-accent bg-card shadow-[0_12px_40px_rgba(0,0,0,0.5)] outline-none md:shadow-[0_16px_48px_rgba(0,0,0,0.55)]',
          className,
        )}
      >
        {children}
      </div>
    </div>,
    document.body,
  )
}

/**
 * 確認視窗（對應「重新拍攝確認」）：
 * 手機 329 寬、標題 17/500；平板 440 寬、標題 26/700，確認鈕帶圖示。
 */
export function ConfirmDialog({
  open,
  onClose,
  onConfirm,
  icon,
  tabletIcon,
  title,
  lines,
  cancelLabel = '取消',
  confirmLabel,
  confirmIcon,
  danger,
  loading,
  confirmDisabled,
  children,
}: {
  open: boolean
  onClose: () => void
  onConfirm: () => void
  icon: IconName
  tabletIcon?: IconName
  title: string
  lines: string[]
  cancelLabel?: string
  confirmLabel: string
  confirmIcon?: IconName
  danger?: boolean
  loading?: boolean
  confirmDisabled?: boolean
  children?: ReactNode
}) {
  const titleId = useId()
  return (
    <Modal open={open} onClose={onClose} labelledBy={titleId} className="max-w-[329px] md:max-w-[440px]">
      <div className="flex flex-col items-center gap-3 px-6 pb-5 pt-7 md:gap-3.5 md:px-7 md:pb-6 md:pt-[30px]">
        <div
          className={cn(
            'flex size-14 items-center justify-center rounded-full md:size-16',
            danger ? 'bg-danger-soft' : 'bg-primary-soft',
          )}
        >
          <Icon name={icon} className={tabletIcon ? 'md:hidden' : undefined} />
          {tabletIcon && <Icon name={tabletIcon} className="hidden md:block" />}
        </div>
        <h2 id={titleId} className="type-title text-center text-ink md:type-step">
          {title}
        </h2>
        <p className="type-body text-center text-ink-secondary">
          {lines.map((line) => (
            <span key={line} className="block md:inline">
              {line}
            </span>
          ))}
        </p>
        {children}
        <div className="flex w-full gap-2.5 pt-2 md:gap-3">
          <Button variant="outline" className="min-w-0 flex-1" onClick={onClose} data-autofocus>
            {cancelLabel}
          </Button>
          <Button
            variant={danger ? 'danger' : 'primary'}
            className="min-w-0 flex-1"
            onClick={onConfirm}
            loading={loading}
            disabled={confirmDisabled}
          >
            {confirmIcon && !loading && <Icon name={confirmIcon} className="hidden md:block" />}
            {confirmLabel}
          </Button>
        </div>
      </div>
    </Modal>
  )
}
