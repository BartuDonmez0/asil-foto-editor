import type { Point } from '../types'

/** Erase along a stroke with destination-out (transparent). */
export function eraseStroke(
  canvas: HTMLCanvasElement,
  from: Point,
  to: Point,
  brushSize: number,
) {
  const ctx = canvas.getContext('2d', { willReadFrequently: true })
  if (!ctx) return
  ctx.save()
  ctx.globalCompositeOperation = 'destination-out'
  ctx.strokeStyle = 'rgba(0,0,0,1)'
  ctx.fillStyle = 'rgba(0,0,0,1)'
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  ctx.lineWidth = brushSize
  ctx.beginPath()
  ctx.moveTo(from.x, from.y)
  ctx.lineTo(to.x, to.y)
  ctx.stroke()
  ctx.restore()
}

export function eraseDot(canvas: HTMLCanvasElement, point: Point, brushSize: number) {
  const ctx = canvas.getContext('2d', { willReadFrequently: true })
  if (!ctx) return
  ctx.save()
  ctx.globalCompositeOperation = 'destination-out'
  ctx.beginPath()
  ctx.arc(point.x, point.y, brushSize / 2, 0, Math.PI * 2)
  ctx.fill()
  ctx.restore()
}
