import { fal } from '@fal-ai/client'
import { canvasToBlob, loadImageFromUrl } from '../imageIO'

export function hasFalKey(): boolean {
  return Boolean(import.meta.env.VITE_FAL_KEY)
}

function configureFal() {
  const key = import.meta.env.VITE_FAL_KEY as string | undefined
  if (!key) throw new Error('VITE_FAL_KEY tanımlı değil. .env dosyasına fal.ai anahtarını ekle.')
  fal.config({ credentials: key })
}

/** Build black canvas with white mask strokes for LaMa. */
export function createMaskCanvas(
  width: number,
  height: number,
  paint: (ctx: CanvasRenderingContext2D) => void,
): HTMLCanvasElement {
  const mask = document.createElement('canvas')
  mask.width = width
  mask.height = height
  const ctx = mask.getContext('2d')
  if (!ctx) throw new Error('Maske oluşturulamadı')
  ctx.fillStyle = '#000000'
  ctx.fillRect(0, 0, width, height)
  ctx.fillStyle = '#ffffff'
  ctx.strokeStyle = '#ffffff'
  paint(ctx)
  return mask
}

function paintMaskStroke(
  ctx: CanvasRenderingContext2D,
  points: { x: number; y: number }[],
  brushSize: number,
) {
  if (points.length === 0) return
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  ctx.lineWidth = brushSize
  ctx.beginPath()
  ctx.moveTo(points[0].x, points[0].y)
  for (let i = 1; i < points.length; i++) {
    ctx.lineTo(points[i].x, points[i].y)
  }
  ctx.stroke()
  for (const p of points) {
    ctx.beginPath()
    ctx.arc(p.x, p.y, brushSize / 2, 0, Math.PI * 2)
    ctx.fill()
  }
}

export async function runLamaInpaint(
  workCanvas: HTMLCanvasElement,
  maskStrokes: { points: { x: number; y: number }[]; brushSize: number }[],
): Promise<void> {
  if (maskStrokes.length === 0) {
    throw new Error('Önce silinecek alanı maske ile boya.')
  }

  configureFal()

  const mask = createMaskCanvas(workCanvas.width, workCanvas.height, (ctx) => {
    for (const stroke of maskStrokes) {
      paintMaskStroke(ctx, stroke.points, stroke.brushSize)
    }
  })

  const imageBlob = await canvasToBlob(workCanvas, 'png')
  const maskBlob = await canvasToBlob(mask, 'png')

  const imageUrl = await fal.storage.upload(imageBlob)
  const maskUrl = await fal.storage.upload(maskBlob)

  const result = await fal.subscribe('fal-ai/lama', {
    input: {
      image_url: imageUrl,
      mask_image_url: maskUrl,
    },
  })

  const data = result.data as {
    image?: { url?: string }
    images?: { url?: string }[]
  }

  const resultUrl = data.image?.url ?? data.images?.[0]?.url
  if (!resultUrl) throw new Error('AI sonucu alınamadı')

  const img = await loadImageFromUrl(resultUrl)
  const ctx = workCanvas.getContext('2d', { willReadFrequently: true })
  if (!ctx) throw new Error('Canvas desteklenmiyor')

  // Draw result at work canvas size (prefer native size when matching)
  if (img.naturalWidth === workCanvas.width && img.naturalHeight === workCanvas.height) {
    ctx.clearRect(0, 0, workCanvas.width, workCanvas.height)
    ctx.drawImage(img, 0, 0)
  } else {
    // Keep editor dimensions; draw scaled only if API returned different size
    ctx.clearRect(0, 0, workCanvas.width, workCanvas.height)
    ctx.drawImage(img, 0, 0, workCanvas.width, workCanvas.height)
  }
}
