import { useRef } from 'react'
import { cn } from '../lib/cn'
import { fieldBox } from './ui'

/**
 * 外觀照設計稿顯示格式化文字（例如「1997/03/08（29 歲）」），
 * 點擊時開啟系統的日期／時間選擇器。
 */
export function PickerField({
  id,
  type,
  value,
  display,
  placeholder,
  onChange,
  invalid,
  max,
  min,
  className,
}: {
  id?: string
  type: 'date' | 'time'
  value: string
  display: string
  placeholder: string
  onChange: (value: string) => void
  invalid?: boolean
  max?: string
  min?: string
  className?: string
}) {
  const ref = useRef<HTMLInputElement>(null)
  return (
    <div className={cn(fieldBox(invalid), 'relative flex items-center px-3 py-2.5', className)}>
      <span className={cn('type-body truncate', value ? 'text-ink' : 'text-ink-muted')}>{value ? display : placeholder}</span>
      <input
        ref={ref}
        id={id}
        type={type}
        value={value}
        max={max}
        min={min}
        aria-invalid={invalid || undefined}
        onChange={(e) => onChange(e.target.value)}
        onClick={() => {
          // 觸控裝置點一下就會開系統選擇器；滑鼠點在透明輸入框上不會，需要手動開
          if (!window.matchMedia('(pointer: fine)').matches) return
          try {
            ref.current?.showPicker?.()
          } catch {
            /* 不支援 showPicker 的瀏覽器維持原生行為 */
          }
        }}
        className="absolute inset-0 size-full cursor-pointer opacity-0"
      />
    </div>
  )
}
