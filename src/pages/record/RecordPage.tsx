import { useEffect, useState } from 'react'
import { useLocation, useNavigate, useParams } from 'react-router'
import { Icon } from '../../components/Icon'
import { ToastView } from '../../components/Toast'
import { Button, NavBar, NavIconButton, Tag } from '../../components/ui'
import { VisitPhotos } from '../../components/VisitPhotos'
import { otherRecords, useVisitDetail, useVisitPhotos } from '../../db/hooks'
import { useIsTablet, useToday } from '../../hooks/common'
import { formatDate } from '../../lib/dates'
import { DIAGNOSIS_FIELDS } from '../../lib/diagnosis'
import { patientLabel, timeOf } from '../../lib/format'
import { Breadcrumb, HeaderChip, SECTION_LABEL, TabletHeader } from '../../layouts/AppShell'
import { patientPagePath, readRecordState, SECTION_ROOT } from './shared'

/** 04 看診詳細紀錄（當天可編輯）／04b 舊紀錄（唯讀，仍可瀏覽這次的所有舌相） */
export function RecordPage() {
  const { visitId } = useParams()
  const detail = useVisitDetail(visitId)
  const navigate = useNavigate()
  const location = useLocation()
  const isTablet = useIsTablet()
  const today = useToday()
  const state = readRecordState(location)
  const section = state.section ?? 'records'
  const [showSaved, setShowSaved] = useState(!!state.saved)

  const [shown, setShown] = useState<{ id: string; createdAt: number } | null>(null)
  const photoCount = useVisitPhotos(visitId)?.length ?? 0

  // 手機的儲存成功提示 3 秒後自動消失；同時清掉 state，重新整理不會再出現
  useEffect(() => {
    if (!state.saved) return
    navigate('.', { replace: true, state: { ...state, saved: false } })
    if (!isTablet) {
      const t = window.setTimeout(() => setShowSaved(false), 3000)
      return () => window.clearTimeout(t)
    }
    // 只在進入頁面時處理一次
  }, [])

  if (detail === undefined) return null
  if (detail === null || detail.visit.status !== 'done') {
    return <p className="p-6 text-center type-body text-ink-secondary">找不到這筆看診紀錄</p>
  }

  const { visit, patient, visits } = detail
  const editable = visit.date === today
  const others = otherRecords(visits, visit)
  const patientPath = patientPagePath(patient.id)
  const recordState = { section, from: state.from }

  const goBack = () => (location.key !== 'default' ? navigate(-1) : navigate(patientPath, { replace: true }))
  const backToPatient = () => (state.from === patientPath ? navigate(-1) : navigate(patientPath))
  const compare = () => navigate(`/records/${visit.id}/compare`, { state: recordState })
  const edit = () => navigate(`/visits/${visit.id}/diagnosis`, { state: { section, edit: true } })
  /** 當天的紀錄可以再加拍；拍完回到表單 */
  const addPhotos = () => navigate(`/visits/${visit.id}/capture`, { state: { section, edit: true } })
  const photoNote = photoCount > 1 ? `共 ${photoCount} 張 ・ 點縮圖瀏覽${editable ? '，可設為代表' : ''}` : null

  if (isTablet) {
    return (
      <div className="flex min-h-0 flex-1 flex-col gap-[18px] overflow-y-auto px-5 pb-7 pt-[22px] xl:px-7">
        <TabletHeader
          breadcrumb={
            <Breadcrumb
              items={[{ label: SECTION_LABEL[section], to: SECTION_ROOT[section] }, { label: patient.name }]}
            />
          }
          title="看診詳細紀錄"
          chips={
            editable ? (
              <HeaderChip>{formatDate(visit.date)} ・ 當天</HeaderChip>
            ) : (
              <>
                <HeaderChip tone="muted">{formatDate(visit.date)}</HeaderChip>
                <HeaderChip tone="outline" icon="lock12">
                  非當天紀錄・唯讀
                </HeaderChip>
              </>
            )
          }
          actions={
            <>
              <Button variant="outline" icon="compare20Blue" onClick={compare} disabled={others.length === 0}>
                舌相對照
              </Button>
              {editable && (
                <Button icon="edit20White" onClick={edit}>
                  編輯處方
                </Button>
              )}
            </>
          }
        />

        {showSaved && (
          <div role="status" className="flex w-full items-center gap-2.5 rounded-xl border border-success bg-success-soft py-2.5 pl-3.5 pr-3">
            <Icon name="checkCircle20Success" />
            <p className="flex-1 type-label text-ink">本次看診紀錄已儲存</p>
            <button type="button" aria-label="關閉提示" onClick={() => setShowSaved(false)} className="flex size-6 items-center justify-center">
              <Icon name="x16Secondary" />
            </button>
          </div>
        )}

        <div className="flex min-h-0 flex-1 flex-col gap-5 lg:flex-row">
          <div className="flex shrink-0 flex-col gap-2.5 rounded-2xl border border-line bg-card p-3.5 lg:w-[380px]">
            <div className="flex items-center justify-between">
              <p className="type-heading text-ink">{editable ? '本次舌相' : '舌相'}</p>
              {shown && <p className="type-caption text-ink-muted">{timeOf(shown.createdAt)} 拍攝</p>}
            </div>
            <VisitPhotos
              visit={visit}
              editable={editable}
              onAdd={editable ? addPhotos : undefined}
              onShownChange={setShown}
              mainClassName="h-[300px]"
            />
            {photoNote && <p className="type-micro text-ink-muted">{photoNote}</p>}
            <p className="flex items-center gap-2">
              <Icon name="user16Blue" />
              <span className="type-caption text-ink-secondary">
                {patientLabel(patient, visit.date)}・ 病歷號 {patient.chartNo}
              </span>
            </p>
          </div>

          <div className="flex min-w-0 flex-1 flex-col rounded-2xl border border-line bg-card p-5">
            {DIAGNOSIS_FIELDS.map((f, i) => (
              <div
                key={f.key}
                className={i < DIAGNOSIS_FIELDS.length - 1 ? 'flex flex-col gap-1.5 border-b border-line py-4' : 'flex flex-col gap-1.5 py-4'}
              >
                <p className="type-label text-primary-strong">{f.recordLabel}</p>
                <p className="whitespace-pre-wrap break-words text-[17px] leading-[1.4] text-ink">{visit.diagnosis[f.key] || '—'}</p>
              </div>
            ))}
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="relative flex h-full min-h-0 flex-col">
      <NavBar
        title="看診詳細紀錄"
        left={<NavIconButton icon="chevronLeft24" label="返回" onClick={goBack} />}
        right={
          <Button variant="orange" size="sm" icon="compare18White" onClick={compare} disabled={others.length === 0} className="-mr-0.5">
            對照
          </Button>
        }
      />
      <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto px-4 pb-3 pt-3.5">
        <div className="flex w-full items-center justify-between gap-2">
          <p className="type-heading text-ink">就診日期 {formatDate(visit.date)}</p>
          {editable ? (
            <Button size="sm" icon="edit18White" onClick={edit}>
              編輯處方
            </Button>
          ) : (
            <Tag tone="muted" className="rounded-md py-[3px]">
              非當天紀錄・唯讀
            </Tag>
          )}
        </div>
        <div className="flex w-full shrink-0 flex-col gap-1.5">
          <VisitPhotos
            visit={visit}
            editable={editable}
            onAdd={editable ? addPhotos : undefined}
            onShownChange={setShown}
            mainClassName="h-[196px]"
          />
          {photoNote && <p className="type-micro text-ink-muted">{photoNote}</p>}
        </div>
        <div className="flex w-full flex-col rounded-[14px] border border-line bg-card p-3">
          {DIAGNOSIS_FIELDS.map((f, i) => (
            <div
              key={f.key}
              className={i < DIAGNOSIS_FIELDS.length - 1 ? 'flex flex-col gap-1 border-b border-line py-2.5' : 'flex flex-col gap-1 py-2.5'}
            >
              <p className="type-label text-primary-strong">{f.recordLabel}</p>
              <p className="whitespace-pre-wrap break-words type-body text-ink">{visit.diagnosis[f.key] || '—'}</p>
            </div>
          ))}
        </div>
      </div>
      <div className="px-4 pb-[calc(12px+env(safe-area-inset-bottom))]">
        <Button variant="outline" block onClick={backToPatient}>
          返回病歷
        </Button>
      </div>
      {showSaved && (
        <div className="pointer-events-none absolute inset-x-4 bottom-[calc(72px+env(safe-area-inset-bottom))]">
          <ToastView message="本次看診紀錄已儲存" />
        </div>
      )}
    </div>
  )
}
