import { useEffect, useState } from 'react'
import { useAuth } from '../lib/auth'
import { ConfirmDialog } from './Dialog'
import { TextInput } from './ui'

const CONFIRM_WORD = '清除'

/** 清除此裝置上的所有帳號與資料；需輸入「清除」才能確認 */
export function WipeDeviceDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { wipeDevice } = useAuth()
  const [typed, setTyped] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    if (!open) setTyped('')
  }, [open])

  return (
    <ConfirmDialog
      open={open}
      onClose={onClose}
      danger
      icon="trash18Danger"
      tabletIcon="trash20Danger"
      title="清除所有本機資料？"
      lines={['此裝置上的帳號、患者、舌相照片與紀錄都會刪除，', '且無法復原。建議先匯出備份。']}
      confirmLabel="清除資料"
      loading={busy}
      confirmDisabled={typed.trim() !== CONFIRM_WORD}
      onConfirm={async () => {
        setBusy(true)
        await wipeDevice()
      }}
    >
      <label className="flex w-full flex-col gap-1.5">
        <span className="type-label text-ink-secondary">請輸入「{CONFIRM_WORD}」以確認</span>
        <TextInput value={typed} onChange={(e) => setTyped(e.target.value)} placeholder={CONFIRM_WORD} autoComplete="off" />
      </label>
    </ConfirmDialog>
  )
}
