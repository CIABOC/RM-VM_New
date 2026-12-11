import { AlertCircle, Camera, IdCard, RotateCcw, Trash2, Upload } from 'lucide-react'
import { useRef, useState, type DragEvent } from 'react'
import type { IdCardSide } from '../api/types'
import { formatBytes, imageFromFile, type CapturedImage } from '../lib/images'
import { CameraCaptureDialog } from './CameraCaptureDialog'
import { cn, Spinner } from './ui'

const LABELS: Record<IdCardSide, string> = { front: 'Front side', back: 'Back side' }

/** Front and back photos of the visitor's identity card: camera capture or upload from the device. */
export function IdCardCapture({ front, back, onChange, errors }: {
  front: CapturedImage | null
  back: CapturedImage | null
  onChange: (side: IdCardSide, image: CapturedImage | null) => void
  errors: Partial<Record<IdCardSide, string>>
}) {
  const [cameraSide, setCameraSide] = useState<IdCardSide | null>(null)

  return (
    <>
      <div className="grid gap-4 md:grid-cols-2">
        <Slot side="front" image={front} onChange={onChange} onCamera={() => setCameraSide('front')} error={errors.front} />
        <Slot side="back" image={back} onChange={onChange} onCamera={() => setCameraSide('back')} error={errors.back} />
      </div>
      {cameraSide && (
        <CameraCaptureDialog
          title={`Capture identity card — ${LABELS[cameraSide].toLowerCase()}`}
          onClose={() => setCameraSide(null)}
          onCapture={(image) => {
            onChange(cameraSide, image)
            setCameraSide(null)
          }}
        />
      )}
    </>
  )
}

function Slot({ side, image, onChange, onCamera, error }: {
  side: IdCardSide
  image: CapturedImage | null
  onChange: (side: IdCardSide, image: CapturedImage | null) => void
  onCamera: () => void
  error?: string
}) {
  const inputRef = useRef<HTMLInputElement>(null)
  const [processing, setProcessing] = useState(false)
  const [localError, setLocalError] = useState<string | null>(null)
  const [dragOver, setDragOver] = useState(false)
  const shownError = localError ?? error

  const handleFile = async (file: File | undefined) => {
    if (!file) return
    setProcessing(true)
    setLocalError(null)
    try {
      onChange(side, await imageFromFile(file))
    } catch (err) {
      setLocalError(err instanceof Error ? err.message : 'The image could not be read.')
    } finally {
      setProcessing(false)
      if (inputRef.current) inputRef.current.value = ''
    }
  }

  const onDrop = (e: DragEvent) => {
    e.preventDefault()
    setDragOver(false)
    handleFile(e.dataTransfer.files?.[0])
  }

  return (
    <div id={side === 'front' ? 'idCardFront' : 'idCardBack'} tabIndex={-1}>
      <p className="label">{LABELS[side]}</p>
      <div
        onDragOver={(e) => {
          e.preventDefault()
          setDragOver(true)
        }}
        onDragLeave={() => setDragOver(false)}
        onDrop={onDrop}
        className={cn(
          'relative flex aspect-[1.586] w-full items-center justify-center overflow-hidden rounded-lg border-2 transition-colors',
          image ? 'border-solid border-line bg-navy-950' : 'border-dashed bg-page/60',
          !image && (dragOver ? 'border-gold-500 bg-gold-50' : shownError ? 'border-red-300' : 'border-line'),
        )}
      >
        {processing ? (
          <div className="flex items-center gap-2 text-sm text-muted"><Spinner /> Processing image…</div>
        ) : image ? (
          <img src={image.dataUrl} alt={`Identity card ${LABELS[side].toLowerCase()}`} className="h-full w-full object-contain" />
        ) : (
          <div className="flex flex-col items-center gap-3 px-4 text-center">
            <IdCard className="h-9 w-9 text-navy-700/40" strokeWidth={1.5} />
            <div className="flex flex-wrap justify-center gap-2">
              <button type="button" className="btn btn-primary px-3 py-2 text-xs" onClick={onCamera}>
                <Camera className="h-3.5 w-3.5" /> Use camera
              </button>
              <button type="button" className="btn btn-secondary px-3 py-2 text-xs" onClick={() => inputRef.current?.click()}>
                <Upload className="h-3.5 w-3.5" /> Upload image
              </button>
            </div>
            <p className="text-xs text-muted">or drag an image here</p>
          </div>
        )}
      </div>

      {image && !processing && (
        <div className="mt-2 flex flex-wrap items-center gap-2">
          <span className="mr-auto text-xs text-muted">{image.width}×{image.height} · {formatBytes(image.bytes)}</span>
          <button type="button" className="btn btn-secondary px-2.5 py-1.5 text-xs" onClick={onCamera}>
            <RotateCcw className="h-3.5 w-3.5" /> Retake
          </button>
          <button type="button" className="btn btn-secondary px-2.5 py-1.5 text-xs" onClick={() => inputRef.current?.click()}>
            <Upload className="h-3.5 w-3.5" /> Replace
          </button>
          <button
            type="button"
            className="btn px-2.5 py-1.5 text-xs text-red-700 hover:bg-red-50"
            onClick={() => {
              setLocalError(null)
              onChange(side, null)
            }}
            aria-label={`Remove ${LABELS[side].toLowerCase()} image`}
          >
            <Trash2 className="h-3.5 w-3.5" /> Remove
          </button>
        </div>
      )}

      {shownError && (
        <p className="mt-1.5 flex items-center gap-1 text-xs font-medium text-red-700" role="alert">
          <AlertCircle className="h-3.5 w-3.5 shrink-0" /> {shownError}
        </p>
      )}

      <input
        ref={inputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp,image/*"
        className="hidden"
        onChange={(e) => handleFile(e.target.files?.[0])}
      />
    </div>
  )
}
