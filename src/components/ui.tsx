import {
  forwardRef,
  useEffect,
  useLayoutEffect,
  useRef,
  type ButtonHTMLAttributes,
  type InputHTMLAttributes,
  type ReactNode,
  type TextareaHTMLAttributes,
} from 'react'
import { Link, type LinkProps } from 'react-router'
import type { IconName } from '../assets/icons'
import { cn } from '../lib/cn'
import { Icon } from './Icon'

/* ───────────── 按鈕 ───────────── */

type ButtonVariant = 'primary' | 'outline' | 'orange' | 'danger'
type ButtonSize = 'lg' | 'sm'

const buttonBase =
  'inline-flex shrink-0 select-none items-center justify-center gap-1.5 whitespace-nowrap transition-[filter,opacity] active:brightness-90 disabled:pointer-events-none disabled:opacity-45 aria-disabled:pointer-events-none aria-disabled:opacity-45'

const buttonSizes: Record<ButtonSize, string> = {
  /* h48 / radius 12 / TCM/Heading */
  lg: 'h-12 rounded-xl px-5 type-heading',
  /* h34 / radius 10 / TCM/Label */
  sm: 'h-[34px] rounded-[10px] px-3 type-label',
}

const buttonVariants: Record<ButtonVariant, string> = {
  primary: 'bg-primary text-on-primary',
  outline: 'border-[1.5px] border-line-accent bg-field text-primary-strong',
  orange: 'bg-orange text-white',
  danger: 'bg-danger text-white',
}

interface ButtonOwnProps {
  variant?: ButtonVariant
  size?: ButtonSize
  icon?: IconName
  block?: boolean
  loading?: boolean
}

export function buttonClass({ variant = 'primary', size = 'lg', block }: ButtonOwnProps = {}) {
  return cn(buttonBase, buttonSizes[size], buttonVariants[variant], block && 'w-full')
}

export function Spinner({ className }: { className?: string }) {
  return (
    <span
      aria-hidden
      className={cn('inline-block size-4 animate-spin rounded-full border-2 border-current border-r-transparent', className)}
    />
  )
}

export function Button({
  variant,
  size,
  icon,
  block,
  loading,
  className,
  children,
  disabled,
  type = 'button',
  ...rest
}: ButtonOwnProps & ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      type={type}
      disabled={disabled || loading}
      className={cn(buttonClass({ variant, size, block }), className)}
      {...rest}
    >
      {loading ? <Spinner /> : icon ? <Icon name={icon} /> : null}
      {children}
    </button>
  )
}

export function LinkButton({ variant, size, icon, block, className, children, ...rest }: ButtonOwnProps & LinkProps) {
  return (
    <Link className={cn(buttonClass({ variant, size, block }), className)} {...rest}>
      {icon && <Icon name={icon} />}
      {children}
    </Link>
  )
}

/** NavBar 左右側 40×40 的圖示按鈕 */
export function NavIconButton({
  icon,
  label,
  className,
  ...rest
}: { icon: IconName; label: string } & ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      type="button"
      aria-label={label}
      className={cn('flex size-10 shrink-0 items-center justify-center rounded-[10px] active:bg-field', className)}
      {...rest}
    >
      <Icon name={icon} />
    </button>
  )
}

/* ───────────── 導覽列（手機） ───────────── */

export function NavBar({ title, left, right, className }: { title: ReactNode; left?: ReactNode; right?: ReactNode; className?: string }) {
  return (
    <header
      className={cn(
        'grid h-[52px] shrink-0 grid-cols-[minmax(40px,1fr)_minmax(0,auto)_minmax(40px,1fr)] items-center gap-2 border-b border-line bg-screen px-3',
        className,
      )}
    >
      <div className="flex items-center justify-start">{left}</div>
      <h1 className="type-title truncate text-center text-ink">{title}</h1>
      <div className="flex items-center justify-end">{right}</div>
    </header>
  )
}

/* ───────────── 表單欄位 ───────────── */

export function ErrorText({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <p role="alert" className={cn('flex items-center gap-1.5 type-caption text-danger', className)}>
      <Icon name="alert14Danger" />
      <span>{children}</span>
    </p>
  )
}

export function Field({
  label,
  required,
  error,
  htmlFor,
  className,
  children,
}: {
  label: string
  required?: boolean
  error?: string | null | false
  htmlFor?: string
  className?: string
  children: ReactNode
}) {
  return (
    <div className={cn('flex min-w-0 flex-col gap-1.5', className)}>
      <label htmlFor={htmlFor} className={cn('type-label', error ? 'text-danger' : 'text-ink-secondary')}>
        {label}
        {required ? ' *' : ''}
      </label>
      {children}
      {error ? <ErrorText>{error}</ErrorText> : null}
    </div>
  )
}

export function fieldBox(invalid?: boolean) {
  return cn(
    'rounded-lg border bg-field text-ink outline-none transition-[border-color,box-shadow]',
    invalid
      ? 'border-danger shadow-[0_0_0_0.5px_var(--color-danger)]'
      : 'border-line focus:border-primary-strong focus:shadow-[0_0_0_0.5px_var(--color-primary-strong)] focus-within:border-primary-strong focus-within:shadow-[0_0_0_0.5px_var(--color-primary-strong)]',
  )
}

export const TextInput = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement> & { invalid?: boolean }>(
  function TextInput({ invalid, className, ...rest }, ref) {
    return (
      <input
        ref={ref}
        aria-invalid={invalid || undefined}
        className={cn(fieldBox(invalid), 'type-body block w-full min-w-0 px-3 py-2.5', className)}
        {...rest}
      />
    )
  },
)

/** 依內容自動長高的多行輸入 */
export const AutoTextArea = forwardRef<
  HTMLTextAreaElement,
  TextareaHTMLAttributes<HTMLTextAreaElement> & { invalid?: boolean }
>(function AutoTextArea({ invalid, className, value, ...rest }, forwardedRef) {
  const innerRef = useRef<HTMLTextAreaElement | null>(null)

  const fit = () => {
    const el = innerRef.current
    if (!el) return
    el.style.height = 'auto'
    el.style.height = `${el.scrollHeight + 2}px`
  }

  useLayoutEffect(fit, [value])
  useEffect(() => {
    window.addEventListener('resize', fit)
    return () => window.removeEventListener('resize', fit)
  }, [])

  return (
    <textarea
      ref={(el) => {
        innerRef.current = el
        if (typeof forwardedRef === 'function') forwardedRef(el)
        else if (forwardedRef) forwardedRef.current = el
      }}
      rows={1}
      value={value}
      aria-invalid={invalid || undefined}
      className={cn(fieldBox(invalid), 'type-body block w-full resize-none overflow-hidden px-3 py-2.5', className)}
      {...rest}
    />
  )
})

/* ───────────── 分段切換 ───────────── */

export function Segmented<T extends string>({
  options,
  value,
  onChange,
  className,
}: {
  options: { value: T; label: string }[]
  value: T
  onChange: (value: T) => void
  className?: string
}) {
  return (
    <div role="tablist" className={cn('flex w-full gap-1 rounded-xl border border-line bg-field p-1', className)}>
      {options.map((o) => {
        const active = o.value === value
        return (
          <button
            key={o.value}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(o.value)}
            className={cn(
              'type-label flex-1 rounded-[9px] py-2 transition-colors',
              active ? 'bg-primary text-on-primary' : 'text-ink-secondary',
            )}
          >
            {o.label}
          </button>
        )
      })}
    </div>
  )
}

/* ───────────── 核取方塊 ───────────── */

export function Checkbox({
  checked,
  onChange,
  children,
  className,
}: {
  checked: boolean
  onChange: (checked: boolean) => void
  children: ReactNode
  className?: string
}) {
  return (
    <label className={cn('flex cursor-pointer select-none items-center gap-2', className)}>
      <input type="checkbox" className="peer sr-only" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      <span
        className={cn(
          'flex size-[18px] shrink-0 items-center justify-center rounded-[5px] peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-primary-strong',
          checked ? 'bg-primary' : 'border-[1.5px] border-line-accent',
        )}
      >
        {checked && <Icon name="check14White" />}
      </span>
      {children}
    </label>
  )
}

/* ───────────── 狀態膠囊與標籤 ───────────── */

export type Tone = 'orange' | 'blue' | 'green'

const pillTones: Record<Tone, string> = {
  orange: 'bg-orange-soft text-orange',
  blue: 'bg-primary-soft text-primary-strong',
  green: 'bg-success-soft text-success',
}

/** 狀態膠囊：radius 12、px10 py4、TCM/Micro */
export function Pill({ tone, children, className }: { tone: Tone; children: ReactNode; className?: string }) {
  return (
    <span className={cn('type-micro inline-flex shrink-0 items-center whitespace-nowrap rounded-xl px-2.5 py-1', pillTones[tone], className)}>
      {children}
    </span>
  )
}

const tagTones = {
  soft: 'bg-primary-soft text-primary-strong',
  solid: 'bg-primary text-on-primary',
  muted: 'bg-raised text-ink-secondary',
} as const

/** 小標籤：radius 6、px8 py2、TCM/Micro */
export function Tag({ tone, children, className }: { tone: keyof typeof tagTones; children: ReactNode; className?: string }) {
  return (
    <span className={cn('type-micro inline-flex shrink-0 items-center whitespace-nowrap rounded-md px-2 py-0.5', tagTones[tone], className)}>
      {children}
    </span>
  )
}

/* ───────────── 搜尋欄 ───────────── */

export function SearchField({
  value,
  onChange,
  placeholder,
  className,
  inputClassName,
  autoFocus,
  onFocus,
  onBlur,
}: {
  value: string
  onChange: (value: string) => void
  placeholder: string
  className?: string
  inputClassName?: string
  autoFocus?: boolean
  onFocus?: () => void
  onBlur?: () => void
}) {
  const ref = useRef<HTMLInputElement>(null)
  return (
    <div className={cn(fieldBox(), 'flex items-center gap-2 rounded-[10px] px-3', className)}>
      <Icon name="search18" />
      <input
        ref={ref}
        type="text"
        inputMode="search"
        enterKeyHint="search"
        autoComplete="off"
        value={value}
        autoFocus={autoFocus}
        placeholder={placeholder}
        onFocus={onFocus}
        onBlur={onBlur}
        onChange={(e) => onChange(e.target.value)}
        className={cn('type-body h-full min-w-0 flex-1 bg-transparent text-ink outline-none', inputClassName)}
      />
      {value && (
        <button
          type="button"
          aria-label="清除搜尋"
          className="-mr-1 flex size-7 items-center justify-center"
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => {
            onChange('')
            ref.current?.focus()
          }}
        >
          <Icon name="x16Muted" />
        </button>
      )}
    </div>
  )
}

/* ───────────── 下拉膠囊（原生 select 疊在上面，手機會跳出系統選單） ───────────── */

export function SelectPill<T extends string>({
  value,
  options,
  onChange,
  label,
  className,
  textClassName = 'type-caption text-ink',
}: {
  value: T
  options: { value: T; label: string }[]
  onChange: (value: T) => void
  label: string
  className?: string
  textClassName?: string
}) {
  const current = options.find((o) => o.value === value)
  return (
    <div
      className={cn(
        'relative flex shrink-0 items-center gap-1 rounded-2xl border border-line bg-field py-1.5 pl-3 pr-2 focus-within:border-primary-strong',
        className,
      )}
    >
      <span className={cn('whitespace-nowrap', textClassName)}>{current?.label}</span>
      <Icon name="chevronDown14" />
      <select
        aria-label={label}
        value={value}
        onChange={(e) => onChange(e.target.value as T)}
        className="absolute inset-0 cursor-pointer opacity-0"
      >
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </div>
  )
}

/* ───────────── 其他 ───────────── */

export function Card({ className, children }: { className?: string; children: ReactNode }) {
  return <div className={cn('rounded-[14px] border border-line bg-card', className)}>{children}</div>
}

/** 本機儲存提示：鎖頭 + 文字（TCM/Micro、text/muted） */
export function LocalNote({ children = '資料與照片僅儲存於本機', className }: { children?: ReactNode; className?: string }) {
  return (
    <p className={cn('flex items-center gap-1.5 type-micro text-ink-muted', className)}>
      <Icon name="lock14Muted" />
      <span>{children}</span>
    </p>
  )
}
