import type { ExportFormat } from './types'

/** Load file into ImageBitmap with EXIF orientation applied. */
export async function loadImageFile(file: File): Promise<ImageBitmap> {
  try {
    return await createImageBitmap(file, { imageOrientation: 'from-image' })
  } catch {
    // Fallback for browsers that reject imageOrientation options
    try {
      return await createImageBitmap(file)
    } catch {
      const url = URL.createObjectURL(file)
      try {
        const img = await new Promise<HTMLImageElement>((resolve, reject) => {
          const el = new Image()
          el.onload = () => resolve(el)
          el.onerror = () => reject(new Error('Görsel yüklenemedi'))
          el.src = url
        })
        return await createImageBitmap(img)
      } finally {
        URL.revokeObjectURL(url)
      }
    }
  }
}

/** Draw bitmap onto a new canvas at 1:1 pixel size. */
export function createWorkCanvas(bitmap: ImageBitmap): HTMLCanvasElement {
  const canvas = document.createElement('canvas')
  canvas.width = bitmap.width
  canvas.height = bitmap.height
  const ctx = canvas.getContext('2d', { willReadFrequently: true })
  if (!ctx) throw new Error('Canvas desteklenmiyor')
  ctx.drawImage(bitmap, 0, 0)
  return canvas
}

export function cloneCanvas(source: HTMLCanvasElement): HTMLCanvasElement {
  const canvas = document.createElement('canvas')
  canvas.width = source.width
  canvas.height = source.height
  const ctx = canvas.getContext('2d', { willReadFrequently: true })
  if (!ctx) throw new Error('Canvas desteklenmiyor')
  ctx.drawImage(source, 0, 0)
  return canvas
}

export function canvasToBlob(
  canvas: HTMLCanvasElement,
  format: ExportFormat,
): Promise<Blob> {
  const mime = format === 'png' ? 'image/png' : 'image/jpeg'
  const quality = format === 'jpeg' ? 1 : undefined
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (!blob) reject(new Error('Dışa aktarım başarısız'))
        else resolve(blob)
      },
      mime,
      quality,
    )
  })
}

export function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  a.click()
  URL.revokeObjectURL(url)
}

export async function loadImageFromUrl(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.crossOrigin = 'anonymous'
    img.onload = () => resolve(img)
    img.onerror = () => reject(new Error('Sonuç görseli yüklenemedi'))
    img.src = url
  })
}

/** Replace work canvas contents with an image at native size when possible. */
export function drawImageOntoCanvas(
  canvas: HTMLCanvasElement,
  image: CanvasImageSource,
  width: number,
  height: number,
) {
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d', { willReadFrequently: true })
  if (!ctx) throw new Error('Canvas desteklenmiyor')
  ctx.drawImage(image, 0, 0, width, height)
}
