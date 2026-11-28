import { useCallback, useEffect, useRef, useState } from 'react'

export type CameraState =
  | { status: 'starting' }
  | { status: 'ready' }
  | { status: 'error'; message: string }

function describeError(err: unknown): string {
  if (!window.isSecureContext) return '需要 HTTPS 連線才能使用相機'
  if (!navigator.mediaDevices?.getUserMedia) return '此瀏覽器不支援相機'
  const name = err instanceof DOMException ? err.name : ''
  if (name === 'NotAllowedError' || name === 'SecurityError') return '相機權限未開啟，請在瀏覽器設定中允許使用相機'
  if (name === 'NotFoundError' || name === 'OverconstrainedError') return '找不到可用的相機'
  if (name === 'NotReadableError') return '相機正被其他程式使用'
  return '無法開啟相機'
}

/** 開啟相機預覽；頁面隱藏時關閉，回到前景再開 */
export function useCamera(facing: 'environment' | 'user') {
  const videoRef = useRef<HTMLVideoElement>(null)
  const streamRef = useRef<MediaStream | null>(null)
  const [state, setState] = useState<CameraState>({ status: 'starting' })
  const [canSwitch, setCanSwitch] = useState(false)

  const stop = useCallback(() => {
    streamRef.current?.getTracks().forEach((t) => t.stop())
    streamRef.current = null
  }, [])

  const start = useCallback(async () => {
    stop()
    setState({ status: 'starting' })
    try {
      if (!navigator.mediaDevices?.getUserMedia) throw new Error('unsupported')
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: false,
        video: { facingMode: { ideal: facing }, width: { ideal: 1920 }, height: { ideal: 1080 } },
      })
      streamRef.current = stream
      const video = videoRef.current
      if (video) {
        video.srcObject = stream
        await video.play().catch(() => {})
      }
      setState({ status: 'ready' })
      const devices = await navigator.mediaDevices.enumerateDevices().catch(() => [])
      setCanSwitch(devices.filter((d) => d.kind === 'videoinput').length > 1)
    } catch (err) {
      setState({ status: 'error', message: describeError(err) })
    }
  }, [facing, stop])

  useEffect(() => {
    void start()
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') stop()
      else void start()
    }
    document.addEventListener('visibilitychange', onVisibility)
    return () => {
      document.removeEventListener('visibilitychange', onVisibility)
      stop()
    }
  }, [start, stop])

  /** 依預覽框（object-cover）實際看到的範圍擷取畫面 */
  const grab = useCallback((): HTMLCanvasElement | null => {
    const video = videoRef.current
    if (!video || !video.videoWidth) return null
    const vw = video.videoWidth
    const vh = video.videoHeight
    const ew = video.clientWidth || vw
    const eh = video.clientHeight || vh
    const scale = Math.max(ew / vw, eh / vh)
    const sw = Math.min(vw, ew / scale)
    const sh = Math.min(vh, eh / scale)
    const sx = (vw - sw) / 2
    const sy = (vh - sh) / 2
    const canvas = document.createElement('canvas')
    canvas.width = Math.round(sw)
    canvas.height = Math.round(sh)
    const ctx = canvas.getContext('2d')
    if (!ctx) return null
    if (facing === 'user') {
      // 前鏡頭預覽是鏡像，存檔也跟預覽一致
      ctx.translate(canvas.width, 0)
      ctx.scale(-1, 1)
    }
    ctx.drawImage(video, sx, sy, sw, sh, 0, 0, canvas.width, canvas.height)
    return canvas
  }, [facing])

  return { videoRef, state, canSwitch, grab, retry: start }
}
