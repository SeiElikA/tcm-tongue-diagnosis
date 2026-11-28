import { useRef, useState } from 'react'
import { useLocation, useNavigate, useParams } from 'react-router'
import { SwitchCamera } from 'lucide-react'
import { icons } from '../../assets/icons'
import { Icon } from '../../components/Icon'
import { PhotoImage } from '../../components/Photo'
import { useToast } from '../../components/Toast'
import { Button, NavBar, NavIconButton, Spinner } from '../../components/ui'
import { useVisitDetail, visitOrdinal } from '../../db/hooks'
import { saveVisitPhoto } from '../../db/repo'
import { useIsTablet } from '../../hooks/common'
import { cn } from '../../lib/cn'
import { patientLabel } from '../../lib/format'
import { processCanvas, processImageFile } from '../../lib/image'
import { useCamera } from './useCamera'

const HINT = '請將舌頭置於框線內，保持光線充足'

/** 02 舌診拍攝：按下快門即進入填寫 */
export function CapturePage() {
  const { visitId } = useParams()
  const detail = useVisitDetail(visitId)
  const navigate = useNavigate()
  const location = useLocation()
  const isTablet = useIsTablet()
  const toast = useToast()
  const [facing, setFacing] = useState<'environment' | 'user'>('environment')
  const camera = useCamera(facing)
  const fileRef = useRef<HTMLInputElement>(null)
  const [saving, setSaving] = useState(false)

  const back = () => {
    if (location.key !== 'default') navigate(-1)
    else navigate('/today', { replace: true })
  }

  if (detail === undefined) return <div className="h-dvh bg-device" />
  if (detail === null) {
    return (
      <div className="flex h-dvh flex-col items-center justify-center gap-4 bg-screen p-6 text-center">
        <p className="type-body text-ink-secondary">找不到這筆掛號</p>
        <Button variant="outline" onClick={() => navigate('/today', { replace: true })}>
          回到今日掛號
        </Button>
      </div>
    )
  }

  const { visit, patient, visits, records } = detail
  const lastPhotoId = visit.photoId ?? records[0]?.photoId ?? null

  async function save(make: () => Promise<Awaited<ReturnType<typeof processCanvas>>>) {
    if (saving) return
    setSaving(true)
    try {
      await saveVisitPhoto(visit.id, await make())
      navigate(`/visits/${visit.id}/diagnosis`, { replace: true, state: location.state })
    } catch {
      toast('照片儲存失敗，請再試一次', 'error')
      setSaving(false)
    }
  }

  function shoot() {
    const canvas = camera.grab()
    if (!canvas) {
      toast('相機尚未就緒', 'error')
      return
    }
    void save(() => processCanvas(canvas))
  }

  function onFile(file: File | undefined) {
    if (!file) return
    void save(() => processImageFile(file))
  }

  const fileInput = (
    <input
      ref={fileRef}
      type="file"
      accept="image/*"
      className="hidden"
      onChange={(e) => {
        onFile(e.target.files?.[0])
        e.target.value = ''
      }}
    />
  )

  const viewfinder = (
    <div className="relative min-h-0 flex-1 overflow-hidden bg-device">
      <video
        ref={camera.videoRef}
        autoPlay
        muted
        playsInline
        className={cn('absolute inset-0 size-full object-cover', facing === 'user' && '-scale-x-100')}
      />
      {camera.state.status === 'ready' && (
        <img
          src={isTablet ? icons.framingGuideTablet : icons.framingGuideMobile}
          alt=""
          aria-hidden
          className="pointer-events-none absolute left-1/2 top-1/2 block max-h-[70%] -translate-x-1/2 -translate-y-1/2"
        />
      )}
      {camera.state.status === 'starting' && (
        <div className="absolute inset-0 flex items-center justify-center text-ink-muted">
          <Spinner className="size-6" />
        </div>
      )}
      {camera.state.status === 'error' && (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 p-8 text-center">
          <div className="flex size-16 items-center justify-center rounded-full bg-primary-soft">
            <Icon name="camera30Blue" />
          </div>
          <p className="type-title text-ink">無法開啟相機</p>
          <p className="type-body text-ink-secondary">{camera.state.message}</p>
          <div className="flex gap-2.5 pt-1">
            <Button variant="outline" onClick={() => void camera.retry()}>
              重試
            </Button>
            <Button icon="camera20White" onClick={() => fileRef.current?.click()}>
              從相簿選擇
            </Button>
          </div>
        </div>
      )}
      {saving && (
        <div className="absolute inset-0 flex items-center justify-center bg-device/60 text-ink">
          <Spinner className="size-7" />
        </div>
      )}
      {!isTablet && camera.state.status === 'ready' && (
        <p className="absolute left-1/2 top-4 -translate-x-1/2 whitespace-nowrap rounded-2xl bg-overlay px-3.5 py-2 type-caption text-ink">
          {HINT}
        </p>
      )}
    </div>
  )

  const shutter = (size: 74 | 88) => (
    <button
      type="button"
      aria-label="拍攝"
      onClick={shoot}
      disabled={camera.state.status !== 'ready' || saving}
      className="block shrink-0 rounded-full transition-transform active:scale-95 disabled:opacity-40"
    >
      <Icon name={size === 74 ? 'shutter74' : 'shutter88'} />
    </button>
  )

  const switchButton = camera.canSwitch && (
    <button
      type="button"
      aria-label="切換前後鏡頭"
      onClick={() => setFacing((f) => (f === 'environment' ? 'user' : 'environment'))}
      className="flex size-12 items-center justify-center rounded-full bg-field text-ink active:brightness-110"
    >
      <SwitchCamera size={22} strokeWidth={2} />
    </button>
  )

  if (isTablet) {
    return (
      <div className="flex h-dvh bg-device">
        <div className="relative flex min-w-0 flex-1 flex-col">
          {viewfinder}
          <button
            type="button"
            onClick={back}
            className="absolute left-6 top-[calc(44px+env(safe-area-inset-top))] flex items-center gap-1.5 rounded-[22px] bg-overlay/90 py-2.5 pl-3 pr-4"
          >
            <Icon name="chevronLeft18" />
            <span className="type-label text-ink">返回</span>
          </button>
          <p className="absolute right-6 top-[calc(44px+env(safe-area-inset-top))] flex max-w-[45%] items-center gap-1.5 rounded-[22px] bg-overlay/90 py-2.5 pl-3 pr-3.5">
            <Icon name="user16Blue" />
            <span className="truncate type-label text-ink">
              {patientLabel(patient)}・ 第 {visitOrdinal(visits, visit)} 次看診
            </span>
          </p>
          {camera.state.status === 'ready' && (
            <p className="absolute left-1/2 top-[calc(100px+env(safe-area-inset-top))] flex -translate-x-1/2 items-center gap-2 whitespace-nowrap rounded-[20px] bg-overlay/88 px-4 py-2.5 xl:top-[calc(48px+env(safe-area-inset-top))]">
              <Icon name="info16" />
              <span className="type-label text-ink">{HINT}</span>
            </p>
          )}
        </div>
        <div className="flex w-[168px] shrink-0 flex-col items-center justify-center gap-3.5 bg-screen py-10">
          <div className="flex flex-1 items-start">{switchButton}</div>
          {shutter(88)}
          <p className="text-center type-caption text-ink-secondary">
            按下快門
            <br />
            即進入填寫
          </p>
          <div className="flex flex-1 items-end">
            <button
              type="button"
              aria-label="從相簿選擇照片"
              onClick={() => fileRef.current?.click()}
              className="relative block size-12 overflow-hidden rounded-[10px] border-2 border-ink bg-field"
            >
              {lastPhotoId ? <PhotoImage photoId={lastPhotoId} className="rounded-lg" /> : <Icon name="gallery20" className="m-auto" />}
            </button>
          </div>
        </div>
        {fileInput}
      </div>
    )
  }

  return (
    <div className="flex h-dvh flex-col bg-screen pt-[env(safe-area-inset-top)]">
      <NavBar title="舌診拍攝" left={<NavIconButton icon="chevronLeft24" label="返回" onClick={back} />} />
      {viewfinder}
      <div className="flex items-center justify-between bg-screen px-5 pb-[calc(6px+env(safe-area-inset-bottom))] pt-[18px]">
        <div className="flex h-20 w-[117px] items-center">
          <button
            type="button"
            aria-label="從相簿選擇照片"
            onClick={() => fileRef.current?.click()}
            className="relative flex size-12 items-center justify-center overflow-hidden rounded-[10px] border-2 border-ink bg-field"
          >
            {lastPhotoId ? <PhotoImage photoId={lastPhotoId} className="rounded-lg" /> : <Icon name="gallery20" />}
          </button>
        </div>
        <div className="flex h-20 w-[119px] items-center justify-center">{shutter(74)}</div>
        <div className="flex h-20 w-[117px] items-center justify-end">{switchButton}</div>
      </div>
      {fileInput}
    </div>
  )
}

