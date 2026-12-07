import { useEffect, useState, type ReactNode } from 'react'
import { Plus, Star, Trash2 } from 'lucide-react'
import { useVisitPhotos } from '../db/hooks'
import { deleteVisitPhoto, LastPhotoError, setRepresentativePhoto } from '../db/repo'
import type { Visit } from '../db/types'
import { cn } from '../lib/cn'
import { timeOf } from '../lib/format'
import { ConfirmDialog } from './Dialog'
import { PhotoImage } from './Photo'
import { useToast } from './Toast'

/**
 * 一次看診的舌相：上方大圖、下方縮圖列。
 * - 預設顯示代表照片，點縮圖可瀏覽其他張。
 * - editable 時可把目前這張設為代表、刪除照片；onAdd 會在縮圖列尾端顯示「加拍」。
 * - 不是 editable 時切換照片只影響畫面（例如對照頁挑選要比較的那一張），不會改動紀錄。
 */
export function VisitPhotos({
  visit,
  editable = false,
  onAdd,
  mainClassName,
  rounded = 'rounded-xl',
  renderMain,
  overlay,
  onShownChange,
}: {
  visit: Pick<Visit, 'id' | 'photoId' | 'status'>
  editable?: boolean
  onAdd?: () => void
  /** 大圖的高度等樣式 */
  mainClassName?: string
  rounded?: string
  /** 包住大圖（例如加上左右滑動） */
  renderMain?: (main: ReactNode) => ReactNode
  /** 疊在大圖上的額外內容（例如前一次／後一次） */
  overlay?: ReactNode
  /** 目前顯示哪一張（給外層顯示拍攝時間等） */
  onShownChange?: (photo: { id: string; createdAt: number } | null) => void
}) {
  const photos = useVisitPhotos(visit.id)
  const toast = useToast()
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [busy, setBusy] = useState(false)

  const list = photos ?? []
  const shownId = (selectedId && list.some((p) => p.id === selectedId) ? selectedId : null) ?? visit.photoId ?? list[0]?.id ?? null
  const shown = list.find((p) => p.id === shownId) ?? null
  const shownIndex = shown ? list.indexOf(shown) : -1
  const isRep = !!shownId && shownId === visit.photoId

  useEffect(() => {
    onShownChange?.(shown)
    // 只在顯示的照片改變時通知
  }, [shown?.id])

  async function makeRepresentative() {
    if (!shownId || busy) return
    setBusy(true)
    try {
      await setRepresentativePhoto(visit.id, shownId)
      toast('已設為代表舌相')
    } catch {
      toast('設定失敗，請再試一次', 'error')
    } finally {
      setBusy(false)
    }
  }

  async function remove() {
    setConfirmDelete(false)
    if (!shownId) return
    try {
      await deleteVisitPhoto(visit.id, shownId)
      setSelectedId(null)
      toast('已刪除照片')
    } catch (err) {
      toast(err instanceof LastPhotoError ? err.message : '刪除失敗，請再試一次', 'error')
    }
  }

  const canDelete = editable && (list.length > 1 || visit.status !== 'done')

  const main = (
    <span className={cn('relative block w-full overflow-hidden', rounded, mainClassName)}>
      <PhotoImage photoId={shownId} full className={rounded} />
      {shownId &&
        (isRep ? (
          <span className="absolute left-2 top-2 flex items-center gap-1 rounded-[10px] bg-orange px-2 py-1 type-micro text-white shadow-[0_2px_8px_rgba(0,0,0,0.35)]">
            <Star size={12} strokeWidth={2.5} fill="currentColor" />
            代表舌相
          </span>
        ) : (
          editable && (
            <button
              type="button"
              onClick={makeRepresentative}
              disabled={busy}
              className="absolute left-2 top-2 flex items-center gap-1 rounded-[10px] border border-orange bg-overlay/90 px-2 py-1 type-micro text-ink active:brightness-110 disabled:opacity-60"
            >
              <Star size={12} strokeWidth={2.5} className="text-orange" />
              設為代表
            </button>
          )
        ))}
      {list.length > 1 && (
        <span className="absolute right-2 top-2 rounded-[10px] bg-overlay/85 px-2 py-1 type-micro text-ink">
          {shownIndex + 1} / {list.length}
        </span>
      )}
      {canDelete && shownId && (
        <button
          type="button"
          aria-label="刪除這張照片"
          onClick={() => setConfirmDelete(true)}
          className="absolute bottom-2 right-2 flex size-9 items-center justify-center rounded-full border border-line-accent bg-overlay/90 text-danger active:brightness-110"
        >
          <Trash2 size={16} strokeWidth={2} />
        </button>
      )}
      {overlay}
    </span>
  )

  const showStrip = list.length > 1 || !!onAdd

  return (
    <div className="flex w-full min-w-0 flex-col gap-2">
      {renderMain ? renderMain(main) : main}
      {showStrip && (
        <div className="flex w-full items-center gap-2 overflow-x-auto pb-0.5 scrollbar-none" role="listbox" aria-label="這次看診的舌相照片">
          {list.map((p, i) => {
            const active = p.id === shownId
            const rep = p.id === visit.photoId
            return (
              <button
                key={p.id}
                type="button"
                role="option"
                aria-selected={active}
                aria-label={`第 ${i + 1} 張，${timeOf(p.createdAt)} 拍攝${rep ? '，代表舌相' : ''}`}
                onClick={() => setSelectedId(p.id)}
                className={cn(
                  'relative size-14 shrink-0 overflow-hidden rounded-[10px] border-2 transition-colors',
                  active ? 'border-primary-strong' : 'border-line',
                )}
              >
                <PhotoImage photoId={p.id} className="rounded-lg" />
                {rep && (
                  <span className="absolute left-0.5 top-0.5 flex size-4 items-center justify-center rounded-full bg-orange text-white">
                    <Star size={10} strokeWidth={2.5} fill="currentColor" />
                  </span>
                )}
              </button>
            )
          })}
          {onAdd && (
            <button
              type="button"
              onClick={onAdd}
              className="flex size-14 shrink-0 flex-col items-center justify-center gap-0.5 rounded-[10px] border border-dashed border-line-accent bg-field text-primary-strong active:bg-primary-soft"
            >
              <Plus size={18} strokeWidth={2.2} />
              <span className="type-micro">加拍</span>
            </button>
          )}
        </div>
      )}
      <ConfirmDialog
        open={confirmDelete}
        onClose={() => setConfirmDelete(false)}
        onConfirm={remove}
        icon="alert18Danger"
        title="刪除這張舌相？"
        lines={[isRep && list.length > 1 ? '這是代表舌相，刪除後會改由最新的一張遞補。' : '刪除後無法復原。']}
        confirmLabel="刪除"
        danger
      />
    </div>
  )
}
