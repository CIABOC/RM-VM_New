import type { ImageUpload } from '../api/types'

/** A captured or uploaded image, already resized and compressed to JPEG in the browser. */
export interface CapturedImage {
  dataUrl: string
  contentType: 'image/jpeg'
  bytes: number
  width: number
  height: number
}

/** Large enough to read every line of an ID card, small enough to keep registration fast. */
const MAX_DIMENSION = 1600
const JPEG_QUALITY = 0.85
const MAX_SOURCE_BYTES = 25 * 1024 * 1024

async function toJpeg(source: CanvasImageSource, width: number, height: number): Promise<CapturedImage> {
  const scale = Math.min(1, MAX_DIMENSION / Math.max(width, height))
  const w = Math.round(width * scale)
  const h = Math.round(height * scale)
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('This browser cannot process images.')
  ctx.fillStyle = '#ffffff' // transparent PNG areas become white, not black
  ctx.fillRect(0, 0, w, h)
  ctx.drawImage(source, 0, 0, w, h)

  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/jpeg', JPEG_QUALITY))
  if (!blob) throw new Error('The image could not be processed.')
  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(reader.result as string)
    reader.onerror = () => reject(new Error('The image could not be processed.'))
    reader.readAsDataURL(blob)
  })
  return { dataUrl, contentType: 'image/jpeg', bytes: blob.size, width: w, height: h }
}

/** Reads an image file chosen from the device (photo orientation is respected). */
export async function imageFromFile(file: File): Promise<CapturedImage> {
  if (file.type && !file.type.startsWith('image/')) {
    throw new Error('Choose an image file (JPEG, PNG or WebP).')
  }
  if (file.size > MAX_SOURCE_BYTES) {
    throw new Error('The file is too large. Choose an image under 25 MB.')
  }
  let bitmap: ImageBitmap
  try {
    bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' })
  } catch {
    throw new Error('This image format cannot be read. Use a JPEG or PNG image.')
  }
  try {
    return await toJpeg(bitmap, bitmap.width, bitmap.height)
  } finally {
    bitmap.close()
  }
}

/** Takes a still from a live camera preview. */
export function imageFromVideo(video: HTMLVideoElement): Promise<CapturedImage> {
  if (!video.videoWidth || !video.videoHeight) {
    return Promise.reject(new Error('The camera is not ready yet.'))
  }
  return toJpeg(video, video.videoWidth, video.videoHeight)
}

export function toUpload(image: CapturedImage | null): ImageUpload | null {
  return image ? { contentType: image.contentType, data: image.dataUrl.slice(image.dataUrl.indexOf(',') + 1) } : null
}

export function formatBytes(bytes: number): string {
  return bytes < 1024 * 1024 ? `${Math.max(1, Math.round(bytes / 1024))} KB` : `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}
