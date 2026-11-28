import { useEffect, useState, useSyncExternalStore } from 'react'
import { msUntilMidnight, todayKey } from '../lib/dates'

export function useMediaQuery(query: string): boolean {
  return useSyncExternalStore(
    (onChange) => {
      const mql = window.matchMedia(query)
      mql.addEventListener('change', onChange)
      return () => mql.removeEventListener('change', onChange)
    },
    () => window.matchMedia(query).matches,
    () => false,
  )
}

/** 平板版面（≥768px） */
export function useIsTablet(): boolean {
  return useMediaQuery('(min-width: 768px)')
}

/** 今天的日期鍵，跨過午夜會自動更新 */
export function useToday(): string {
  const [today, setToday] = useState(todayKey)
  useEffect(() => {
    let timer: number
    const schedule = () => {
      timer = window.setTimeout(() => {
        setToday(todayKey())
        schedule()
      }, msUntilMidnight() + 500)
    }
    schedule()
    const onVisible = () => document.visibilityState === 'visible' && setToday(todayKey())
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      window.clearTimeout(timer)
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [])
  return today
}

/** Blob → 物件網址，元件卸載或 Blob 改變時釋放 */
export function useObjectUrl(blob: Blob | null | undefined): string | null {
  const [url, setUrl] = useState<string | null>(null)
  useEffect(() => {
    if (!blob) {
      setUrl(null)
      return
    }
    const next = URL.createObjectURL(blob)
    setUrl(next)
    return () => URL.revokeObjectURL(next)
  }, [blob])
  return url
}
