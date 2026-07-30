import type { Point, Rect } from '../types'

export function normalizeRect(a: Point, b: Point): Rect {
  const x = Math.min(a.x, b.x)
  const y = Math.min(a.y, b.y)
  const w = Math.abs(b.x - a.x)
  const h = Math.abs(b.y - a.y)
  return { x, y, w, h }
}

export function clampRectToCanvas(rect: Rect, width: number, height: number): Rect {
  const x = Math.max(0, Math.min(Math.floor(rect.x), width - 1))
  const y = Math.max(0, Math.min(Math.floor(rect.y), height - 1))
  const w = Math.max(1, Math.min(Math.floor(rect.w), width - x))
  const h = Math.max(1, Math.min(Math.floor(rect.h), height - y))
  return { x, y, w, h }
}

/** Crop work canvas in-place to rect (1:1 pixels, no resampling). */
export function applyCrop(canvas: HTMLCanvasElement, rect: Rect): void {
  const clipped = clampRectToCanvas(rect, canvas.width, canvas.height)
  const ctx = canvas.getContext('2d', { willReadFrequently: true })
  if (!ctx) return
  const data = ctx.getImageData(clipped.x, clipped.y, clipped.w, clipped.h)
  canvas.width = clipped.w
  canvas.height = clipped.h
  const next = canvas.getContext('2d', { willReadFrequently: true })
  next?.putImageData(data, 0, 0)
}
