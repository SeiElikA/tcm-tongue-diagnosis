const WEEKDAYS = ['日', '一', '二', '三', '四', '五', '六']

const pad = (n: number) => String(n).padStart(2, '0')

/** 本地時間的 YYYY-MM-DD */
export function toDateKey(d: Date = new Date()): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

export function todayKey(): string {
  return toDateKey(new Date())
}

/** HH:mm */
export function nowTime(d: Date = new Date()): string {
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`
}

export function parseDateKey(key: string): Date {
  const [y, m, d] = key.split('-').map(Number)
  return new Date(y, m - 1, d)
}

/** 2026/11/28 */
export function formatDate(key: string): string {
  return key.replaceAll('-', '/')
}

/** 2026/11/28（六） */
export function formatDateWeekday(key: string): string {
  return `${formatDate(key)}（${WEEKDAYS[parseDateKey(key).getDay()]}）`
}

/** 11/28 */
export function formatMonthDay(key: string): string {
  const [, m, d] = key.split('-')
  return `${m}/${d}`
}

/** 2026 年 11 月 */
export function formatYearMonth(key: string): string {
  const [y, m] = key.split('-')
  return `${y} 年 ${Number(m)} 月`
}

/** 足歲 */
export function ageOn(birthDate: string, on: string = todayKey()): number {
  const [by, bm, bd] = birthDate.split('-').map(Number)
  const [y, m, d] = on.split('-').map(Number)
  let age = y - by
  if (m < bm || (m === bm && d < bd)) age -= 1
  return Math.max(0, age)
}

export function addDays(key: string, days: number): string {
  const d = parseDateKey(key)
  d.setDate(d.getDate() + days)
  return toDateKey(d)
}

export function addMonths(key: string, months: number): string {
  const d = parseDateKey(key)
  d.setMonth(d.getMonth() + months)
  return toDateKey(d)
}

/** 毫秒到下一個午夜，用來在跨日時刷新「今天」 */
export function msUntilMidnight(now: Date = new Date()): number {
  const next = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1)
  return next.getTime() - now.getTime()
}
