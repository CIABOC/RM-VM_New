import { Camera, CameraOff, RefreshCw } from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'
import { imageFromVideo, type CapturedImage } from '../lib/images'
import { Alert, Modal, Spinner } from './ui'

function cameraErrorMessage(error: unknown): string {
  const name = error instanceof DOMException ? error.name : ''
  switch (name) {
    case 'NotAllowedError':
    case 'SecurityError':
      return 'Camera access was blocked. Click the camera icon in the browser address bar, choose "Allow", then try again — or upload an image instead.'
    case 'NotFoundError':
    case 'OverconstrainedError':
      return 'No camera was found on this computer. Connect a camera or upload an image instead.'
    case 'NotReadableError':
    case 'AbortError':
      return 'The camera is being used by another application. Close it and try again.'
    default:
      return 'The camera could not be started. Upload an image instead.'
  }
}

/**
 * Live camera preview for photographing one side of an identity card. Supports choosing between
 * several cameras (e.g. a webcam and a document camera); the browser asks for permission once.
 */
export function CameraCaptureDialog({ title, onCapture, onClose }: {
  title: string
  onCapture: (image: CapturedImage) => void
  onClose: () => void
}) {
  const videoRef = useRef<HTMLVideoElement>(null)
  const streamRef = useRef<MediaStream | null>(null)
  const [devices, setDevices] = useState<MediaDeviceInfo[]>([])
  const [requestedDevice, setRequestedDevice] = useState<string>('')
  const [activeDevice, setActiveDevice] = useState<string>('')
  const [ready, setReady] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [capturing, setCapturing] = useState(false)

  const stop = useCallback(() => {
    streamRef.current?.getTracks().forEach((t) => t.stop())
    streamRef.current = null
  }, [])

  useEffect(() => {
    let cancelled = false
    setReady(false)
    setError(null)

    if (!navigator.mediaDevices?.getUserMedia) {
      setError('Camera access needs a secure connection (HTTPS). Upload an image instead.')
      return
    }

    const size = { width: { ideal: 1920 }, height: { ideal: 1080 } }
    navigator.mediaDevices
      .getUserMedia({
        audio: false,
        video: requestedDevice ? { deviceId: { exact: requestedDevice }, ...size } : { facingMode: { ideal: 'environment' }, ...size },
      })
      .then(async (stream) => {
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop())
          return
        }
        stop()
        streamRef.current = stream
        if (videoRef.current) {
          videoRef.current.srcObject = stream
          await videoRef.current.play().catch(() => {})
        }
        setActiveDevice(stream.getVideoTracks()[0]?.getSettings().deviceId ?? '')
        // Device labels are only available once permission has been granted.
        const all = await navigator.mediaDevices.enumerateDevices()
        if (!cancelled) setDevices(all.filter((d) => d.kind === 'videoinput'))
      })
      .catch((err) => {
        if (!cancelled) setError(cameraErrorMessage(err))
      })

    return () => {
      cancelled = true
      stop()
    }
  }, [requestedDevice, stop])

  const capture = async () => {
    if (!videoRef.current || !ready) return
    setCapturing(true)
    try {
      const image = await imageFromVideo(videoRef.current)
      stop()
      onCapture(image)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'The photo could not be taken.')
    } finally {
      setCapturing(false)
    }
  }

  return (
    <Modal
      open
      onClose={onClose}
      title={title}
      size="lg"
      labelledBy="camera-title"
      footer={
        <>
          <button className="btn btn-secondary" onClick={onClose}>Cancel</button>
          <button className="btn btn-primary" onClick={capture} disabled={!!error || capturing} data-autofocus>
            {capturing ? <Spinner /> : <Camera className="h-4 w-4" />} Capture photo
          </button>
        </>
      }
    >
      {error ? (
        <Alert tone="error" icon={<CameraOff className="h-4 w-4" />} title="Camera unavailable">{error}</Alert>
      ) : (
        <div className="space-y-3">
          <div className="relative aspect-video overflow-hidden rounded-lg bg-navy-950">
            <video
              ref={videoRef}
              className="h-full w-full object-contain"
              playsInline
              muted
              onLoadedData={() => setReady(true)}
            />
            {!ready && (
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 text-sm text-white/80">
                <Spinner className="h-6 w-6" />
                Starting camera… If the browser asks, choose “Allow”.
              </div>
            )}
            {ready && (
              // Framing guide in ID-card proportions (85.6 × 54 mm). The whole frame is captured.
              <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                <div className="aspect-[1.586] w-[72%] rounded-xl border-2 border-dashed border-gold-400/90 shadow-[0_0_0_9999px_rgba(4,26,53,0.35)]" />
                <p className="absolute bottom-3 rounded-full bg-navy-950/70 px-3 py-1 text-xs font-medium text-white">
                  Place the card inside the frame, then press Capture
                </p>
              </div>
            )}
          </div>

          {devices.length > 1 && (
            <div className="flex items-center gap-2">
              <RefreshCw className="h-4 w-4 text-muted" />
              <label htmlFor="camera-device" className="text-sm text-muted">Camera</label>
              <select
                id="camera-device"
                className="input max-w-sm py-1.5 text-sm"
                value={activeDevice}
                onChange={(e) => setRequestedDevice(e.target.value)}
              >
                {devices.map((d, i) => (
                  <option key={d.deviceId} value={d.deviceId}>{d.label || `Camera ${i + 1}`}</option>
                ))}
              </select>
            </div>
          )}
        </div>
      )}
    </Modal>
  )
}
