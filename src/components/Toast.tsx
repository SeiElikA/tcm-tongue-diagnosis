import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { cn } from '../lib/cn'
import { Icon } from './Icon'

type ToastTone = 'success' | 'error'

interface ToastState {
  id: number
  message: string
  tone: ToastTone
}

const ToastContext = createContext<(message: string, tone?: ToastTone) => void>(() => {})

/** 對應「04 儲存成功」的提示樣式：status/success-soft + 1px status/success，48 高、radius 12 */
export function ToastView({ message, tone = 'success', className }: { message: string; tone?: ToastTone; className?: string }) {
  return (
    <div
      role="status"
      className={cn(
        'flex min-h-12 animate-toast-in items-center gap-2.5 rounded-xl border px-3.5 py-3 shadow-[0_8px_24px_rgba(0,0,0,0.45)]',
        tone === 'success' ? 'border-success bg-success-soft' : 'border-danger bg-danger-soft',
        className,
      )}
    >
      <Icon name={tone === 'success' ? 'checkCircle20Success' : 'alert18Danger'} />
      <p className="type-label text-ink">{message}</p>
    </div>
  )
}

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toast, setToast] = useState<ToastState | null>(null)
  const timer = useRef<number | undefined>(undefined)

  const show = useCallback((message: string, tone: ToastTone = 'success') => {
    window.clearTimeout(timer.current)
    setToast({ id: Date.now(), message, tone })
    timer.current = window.setTimeout(() => setToast(null), 3000)
  }, [])

  useEffect(() => () => window.clearTimeout(timer.current), [])

  return (
    <ToastContext.Provider value={show}>
      {children}
      {toast &&
        createPortal(
          <div className="pointer-events-none fixed inset-x-4 bottom-[calc(72px+env(safe-area-inset-bottom))] z-[60] flex justify-center md:inset-x-auto md:bottom-8 md:right-8">
            <ToastView key={toast.id} message={toast.message} tone={toast.tone} className="w-full md:w-auto md:min-w-[320px]" />
          </div>,
          document.body,
        )}
    </ToastContext.Provider>
  )
}

export function useToast() {
  return useContext(ToastContext)
}
