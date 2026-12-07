import { useRef, type ReactNode, type PointerEvent } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../db/db'
import { useObjectUrl } from '../hooks/common'
import { cn } from '../lib/cn'
import { Icon } from './Icon'

/**
 * 舌相照片：填滿外框（object-cover）。
 * 大圖用原圖，縮圖格用 480px 縮圖。
 */
export function PhotoImage({
  photoId,
  full = false,
  alt = '舌相照片',
  className,
}: {
  photoId: string | null | undefined
  full?: boolean
  alt?: string
  className?: string
}) {
  const blob = useLiveQuery(async () => {
    if (!photoId) return null
    const photo = await db.photos.get(photoId)
    if (!photo) return null
    return full ? photo.image : photo.thumb
  }, [photoId, full])
  const url = useObjectUrl(blob)
  return (
    <span className={cn('absolute inset-0 block overflow-hidden bg-raised', className)}>
      {url && <img src={url} alt={alt} draggable={false} className="absolute inset-0 size-full max-w-none object-cover" />}
    </span>
  )
}

/** 照片上的「前一張／下一張」：overlay 底、border/accent 外框，9px 文字 */
export function PhotoSideNav({
  direction,
  disabled,
  onClick,
  className,
  large,
  label,
}: {
  direction: 'prev' | 'next'
  disabled?: boolean
  onClick: () => void
  className?: string
  /** 平板版 40×72 */
  large?: boolean
  /** 預設「前一張／下一張」 */
  label?: string
}) {
  const text = label ?? (direction === 'prev' ? '前一張' : '下一張')
  return (
    <button
      type="button"
      aria-label={text}
      disabled={disabled}
      onClick={(e) => {
        e.preventDefault()
        e.stopPropagation()
        onClick()
      }}
      className={cn(
        'absolute top-1/2 z-10 flex -translate-y-1/2 flex-col items-center justify-center gap-0.5 rounded-lg border border-line-accent bg-overlay transition-opacity disabled:opacity-35',
        large ? 'h-[72px] w-10' : 'h-16 w-[34px]',
        className,
      )}
    >
      <Icon name={direction === 'prev' ? 'chevronLeft24' : 'chevronRight24'} size={20} />
      <span className="text-[9px] leading-[1.3] text-ink">{text}</span>
    </button>
  )
}

/** 舊 → 新排列的圓點，目前位置是長條 */
export function PagerDots({ total, activeFromNewest }: { total: number; activeFromNewest: number }) {
  const shown = Math.min(total, 6)
  const activeIndex = shown - 1 - Math.min(activeFromNewest, shown - 1)
  return (
    <div className="flex items-center gap-1.5" aria-hidden>
      {Array.from({ length: shown }, (_, i) => (
        <span
          key={i}
          className={cn('h-1.5 rounded-[3px]', i === activeIndex ? 'w-4 bg-primary-strong' : 'w-1.5 bg-line-accent')}
        />
      ))}
    </div>
  )
}

/** 左右滑動切換（觸控與滑鼠拖曳） */
export function Swipeable({
  onPrev,
  onNext,
  className,
  children,
}: {
  /** 往右滑：看更早 */
  onPrev?: () => void
  /** 往左滑：看較新 */
  onNext?: () => void
  className?: string
  children: ReactNode
}) {
  const start = useRef<{ x: number; y: number; id: number } | null>(null)
  const swiped = useRef(false)

  const onPointerDown = (e: PointerEvent) => {
    start.current = { x: e.clientX, y: e.clientY, id: e.pointerId }
    swiped.current = false
  }
  const onPointerUp = (e: PointerEvent) => {
    const s = start.current
    start.current = null
    if (!s || s.id !== e.pointerId) return
    const dx = e.clientX - s.x
    const dy = e.clientY - s.y
    if (Math.abs(dx) < 40 || Math.abs(dx) < Math.abs(dy) * 1.5) return
    swiped.current = true
    if (dx > 0) onPrev?.()
    else onNext?.()
  }

  return (
    <div
      className={cn('touch-pan-y', className)}
      onPointerDown={onPointerDown}
      onPointerUp={onPointerUp}
      onPointerCancel={() => (start.current = null)}
      onClickCapture={(e) => {
        // 滑動結束時不要觸發點擊
        if (swiped.current) {
          e.preventDefault()
          e.stopPropagation()
          swiped.current = false
        }
      }}
    >
      {children}
    </div>
  )
}
