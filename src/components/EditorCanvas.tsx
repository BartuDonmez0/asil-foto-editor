import {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
} from 'react'
import { ImageHistory } from '../lib/history'
import {
  canvasToBlob,
  createWorkCanvas,
  downloadBlob,
  loadImageFile,
} from '../lib/imageIO'
import { applyCrop, normalizeRect, clampRectToCanvas } from '../lib/tools/crop'
import { eraseDot, eraseStroke } from '../lib/tools/erase'
import { hasFalKey, runLamaInpaint } from '../lib/tools/aiInpaint'
import type { ExportFormat, Point, Rect, Tool } from '../lib/types'

export interface EditorHandle {
  openFile: (file: File) => Promise<void>
  undo: () => void
  redo: () => void
  applyCrop: () => void
  applyAi: () => Promise<void>
  clearMask: () => void
  download: (format: ExportFormat) => Promise<void>
  getMeta: () => { width: number; height: number } | null
}

interface EditorCanvasProps {
  tool: Tool
  brushSize: number
  onHistoryChange: (state: { canUndo: boolean; canRedo: boolean }) => void
  onImageChange: (hasImage: boolean, meta: { width: number; height: number } | null) => void
  onCropReady: (ready: boolean) => void
  onMaskReady: (ready: boolean) => void
  onStatus: (message: string | null) => void
  onAiBusy: (busy: boolean) => void
}

interface MaskStroke {
  points: Point[]
  brushSize: number
}

export const EditorCanvas = forwardRef<EditorHandle, EditorCanvasProps>(
  function EditorCanvas(
    {
      tool,
      brushSize,
      onHistoryChange,
      onImageChange,
      onCropReady,
      onMaskReady,
      onStatus,
      onAiBusy,
    },
    ref,
  ) {
    const viewportRef = useRef<HTMLDivElement>(null)
    const viewRef = useRef<HTMLCanvasElement>(null)
    const workRef = useRef<HTMLCanvasElement | null>(null)
    const historyRef = useRef(new ImageHistory())
    const fileNameRef = useRef('foto')

    const [zoom, setZoom] = useState(1)
    const [pan, setPan] = useState({ x: 0, y: 0 })
    const [hasImage, setHasImage] = useState(false)
    const zoomRef = useRef(1)
    const panRef = useRef({ x: 0, y: 0 })

    const dragRef = useRef<{
      mode: 'pan' | 'crop' | 'erase' | 'ai' | null
      start: Point
      last: Point
      spacePan: boolean
    }>({ mode: null, start: { x: 0, y: 0 }, last: { x: 0, y: 0 }, spacePan: false })

    const cropRectRef = useRef<Rect | null>(null)
    const maskStrokesRef = useRef<MaskStroke[]>([])
    const eraseDirtyRef = useRef(false)
    const panStartRef = useRef({ x: 0, y: 0, panX: 0, panY: 0 })

    const emitHistory = useCallback(() => {
      onHistoryChange({
        canUndo: historyRef.current.canUndo,
        canRedo: historyRef.current.canRedo,
      })
    }, [onHistoryChange])

    const redraw = useCallback(() => {
      const view = viewRef.current
      const work = workRef.current
      const viewport = viewportRef.current
      if (!view || !work || !viewport) return

      const cssW = viewport.clientWidth
      const cssH = viewport.clientHeight
      if (cssW < 2 || cssH < 2) return

      const zoom = zoomRef.current
      const pan = panRef.current
      const dpr = window.devicePixelRatio || 1
      view.width = Math.max(1, Math.floor(cssW * dpr))
      view.height = Math.max(1, Math.floor(cssH * dpr))
      view.style.width = `${cssW}px`
      view.style.height = `${cssH}px`

      const ctx = view.getContext('2d')
      if (!ctx) return
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      ctx.clearRect(0, 0, cssW, cssH)

      // Checkerboard for transparency
      const size = 12
      for (let y = 0; y < cssH; y += size) {
        for (let x = 0; x < cssW; x += size) {
          ctx.fillStyle = (x / size + y / size) % 2 === 0 ? '#d8d2c8' : '#ebe6de'
          ctx.fillRect(x, y, size, size)
        }
      }

      const drawW = work.width * zoom
      const drawH = work.height * zoom
      const ox = cssW / 2 + pan.x - drawW / 2
      const oy = cssH / 2 + pan.y - drawH / 2

      ctx.imageSmoothingEnabled = zoom < 1
      ctx.drawImage(work, ox, oy, drawW, drawH)

      // Crop overlay
      const crop = cropRectRef.current
      if (tool === 'crop' && crop && crop.w > 0 && crop.h > 0) {
        ctx.save()
        ctx.fillStyle = 'rgba(20, 18, 14, 0.45)'
        ctx.fillRect(ox, oy, drawW, drawH)
        ctx.clearRect(ox + crop.x * zoom, oy + crop.y * zoom, crop.w * zoom, crop.h * zoom)
        ctx.strokeStyle = '#1a5c4a'
        ctx.lineWidth = 2
        ctx.strokeRect(ox + crop.x * zoom, oy + crop.y * zoom, crop.w * zoom, crop.h * zoom)
        ctx.restore()
      }

      // AI mask overlay
      if (tool === 'ai' && maskStrokesRef.current.length > 0) {
        ctx.save()
        ctx.translate(ox, oy)
        ctx.scale(zoom, zoom)
        ctx.strokeStyle = 'rgba(196, 72, 54, 0.85)'
        ctx.fillStyle = 'rgba(196, 72, 54, 0.45)'
        ctx.lineCap = 'round'
        ctx.lineJoin = 'round'
        for (const stroke of maskStrokesRef.current) {
          ctx.lineWidth = stroke.brushSize
          if (stroke.points.length === 1) {
            const p = stroke.points[0]
            ctx.beginPath()
            ctx.arc(p.x, p.y, stroke.brushSize / 2, 0, Math.PI * 2)
            ctx.fill()
          } else if (stroke.points.length > 1) {
            ctx.beginPath()
            ctx.moveTo(stroke.points[0].x, stroke.points[0].y)
            for (let i = 1; i < stroke.points.length; i++) {
              ctx.lineTo(stroke.points[i].x, stroke.points[i].y)
            }
            ctx.stroke()
          }
        }
        ctx.restore()
      }
    }, [tool])

    useEffect(() => {
      redraw()
    }, [redraw, hasImage, zoom, pan])

    useEffect(() => {
      const viewport = viewportRef.current
      if (!viewport) return
      const ro = new ResizeObserver(() => {
        if (workRef.current) redraw()
      })
      ro.observe(viewport)
      return () => ro.disconnect()
    }, [redraw])

    useEffect(() => {
      const onKeyDown = (e: KeyboardEvent) => {
        if (e.code === 'Space') dragRef.current.spacePan = true
      }
      const onKeyUp = (e: KeyboardEvent) => {
        if (e.code === 'Space') dragRef.current.spacePan = false
      }
      window.addEventListener('keydown', onKeyDown)
      window.addEventListener('keyup', onKeyUp)
      return () => {
        window.removeEventListener('keydown', onKeyDown)
        window.removeEventListener('keyup', onKeyUp)
      }
    }, [])

    const setViewTransform = useCallback((nextZoom: number, nextPan: { x: number; y: number }) => {
      const z = Math.min(8, Math.max(0.05, nextZoom))
      zoomRef.current = z
      panRef.current = nextPan
      setZoom(z)
      setPan(nextPan)
    }, [])

    const fitToView = useCallback(
      (w: number, h: number) => {
        const viewport = viewportRef.current
        if (!viewport) return
        const pad = 48
        const vw = Math.max(viewport.clientWidth, 1)
        const vh = Math.max(viewport.clientHeight, 1)
        const zx = (vw - pad) / w
        const zy = (vh - pad) / h
        const next = Math.min(1, zx, zy)
        setViewTransform(Number.isFinite(next) && next > 0 ? next : 0.2, { x: 0, y: 0 })
      },
      [setViewTransform],
    )

    const screenToImage = useCallback((clientX: number, clientY: number): Point | null => {
      const view = viewRef.current
      const work = workRef.current
      if (!view || !work) return null
      const zoom = zoomRef.current
      const pan = panRef.current
      const rect = view.getBoundingClientRect()
      const cssW = rect.width
      const cssH = rect.height
      const drawW = work.width * zoom
      const drawH = work.height * zoom
      const ox = cssW / 2 + pan.x - drawW / 2
      const oy = cssH / 2 + pan.y - drawH / 2
      const x = (clientX - rect.left - ox) / zoom
      const y = (clientY - rect.top - oy) / zoom
      return { x, y }
    }, [])

    const openFile = useCallback(
      async (file: File) => {
        const bitmap = await loadImageFile(file)
        const canvas = createWorkCanvas(bitmap)
        bitmap.close()
        workRef.current = canvas
        historyRef.current.clear()
        cropRectRef.current = null
        maskStrokesRef.current = []
        fileNameRef.current = file.name.replace(/\.[^.]+$/, '') || 'foto'
        setHasImage(true)
        onImageChange(true, { width: canvas.width, height: canvas.height })
        onCropReady(false)
        onMaskReady(false)
        emitHistory()
        onStatus(`${canvas.width} × ${canvas.height} px yüklendi`)
        // Layout önce yüksekliği alsın, sonra sığdır ve çiz
        requestAnimationFrame(() => {
          fitToView(canvas.width, canvas.height)
          requestAnimationFrame(() => redraw())
        })
      },
      [emitHistory, fitToView, onCropReady, onImageChange, onMaskReady, onStatus, redraw],
    )

    useImperativeHandle(
      ref,
      () => ({
        openFile,
        undo: () => {
          const work = workRef.current
          if (!work) return
          if (historyRef.current.undo(work)) {
            cropRectRef.current = null
            maskStrokesRef.current = []
            onCropReady(false)
            onMaskReady(false)
            onImageChange(true, { width: work.width, height: work.height })
            emitHistory()
            redraw()
          }
        },
        redo: () => {
          const work = workRef.current
          if (!work) return
          if (historyRef.current.redo(work)) {
            cropRectRef.current = null
            maskStrokesRef.current = []
            onCropReady(false)
            onMaskReady(false)
            onImageChange(true, { width: work.width, height: work.height })
            emitHistory()
            redraw()
          }
        },
        applyCrop: () => {
          const work = workRef.current
          const crop = cropRectRef.current
          if (!work || !crop || crop.w < 1 || crop.h < 1) return
          historyRef.current.push(work)
          applyCrop(work, crop)
          cropRectRef.current = null
          onCropReady(false)
          onImageChange(true, { width: work.width, height: work.height })
          emitHistory()
          fitToView(work.width, work.height)
          onStatus(`Kırpıldı: ${work.width} × ${work.height} px`)
          redraw()
        },
        clearMask: () => {
          maskStrokesRef.current = []
          onMaskReady(false)
          redraw()
        },
        applyAi: async () => {
          const work = workRef.current
          if (!work) return
          if (!hasFalKey()) {
            onStatus('AI için .env dosyasına VITE_FAL_KEY ekle (fal.ai).')
            return
          }
          if (maskStrokesRef.current.length === 0) {
            onStatus('Önce silinecek alanı boya.')
            return
          }
          onAiBusy(true)
          onStatus('AI nesne silme çalışıyor…')
          try {
            historyRef.current.push(work)
            await runLamaInpaint(work, maskStrokesRef.current)
            maskStrokesRef.current = []
            onMaskReady(false)
            emitHistory()
            onStatus('AI silme tamamlandı')
            redraw()
          } catch (err) {
            historyRef.current.undo(work)
            emitHistory()
            onStatus(err instanceof Error ? err.message : 'AI hatası')
          } finally {
            onAiBusy(false)
          }
        },
        download: async (format: ExportFormat) => {
          const work = workRef.current
          if (!work) return
          const blob = await canvasToBlob(work, format)
          const ext = format === 'png' ? 'png' : 'jpg'
          downloadBlob(blob, `${fileNameRef.current}-asil.${ext}`)
          onStatus(`İndirildi (${format.toUpperCase()}, ${work.width}×${work.height})`)
        },
        getMeta: () => {
          const work = workRef.current
          if (!work) return null
          return { width: work.width, height: work.height }
        },
      }),
      [
        emitHistory,
        fitToView,
        onAiBusy,
        onCropReady,
        onImageChange,
        onMaskReady,
        onStatus,
        openFile,
        redraw,
      ],
    )

    const onWheel = (e: React.WheelEvent) => {
      if (!hasImage) return
      e.preventDefault()
      const factor = e.deltaY < 0 ? 1.08 : 1 / 1.08
      setViewTransform(zoomRef.current * factor, panRef.current)
    }

    const onPointerDown = (e: React.PointerEvent) => {
      if (!hasImage || !workRef.current) return
      const view = viewRef.current
      if (!view) return
      view.setPointerCapture(e.pointerId)

      const usePan = tool === 'pan' || dragRef.current.spacePan || e.button === 1
      if (usePan) {
        dragRef.current.mode = 'pan'
        panStartRef.current = {
          x: e.clientX,
          y: e.clientY,
          panX: panRef.current.x,
          panY: panRef.current.y,
        }
        return
      }

      const imgPt = screenToImage(e.clientX, e.clientY)
      if (!imgPt) return

      if (tool === 'crop') {
        dragRef.current.mode = 'crop'
        dragRef.current.start = imgPt
        cropRectRef.current = { x: imgPt.x, y: imgPt.y, w: 0, h: 0 }
        onCropReady(false)
        redraw()
        return
      }

      if (tool === 'erase') {
        dragRef.current.mode = 'erase'
        dragRef.current.last = imgPt
        eraseDirtyRef.current = false
        historyRef.current.push(workRef.current)
        eraseDot(workRef.current, imgPt, brushSize)
        eraseDirtyRef.current = true
        emitHistory()
        redraw()
        return
      }

      if (tool === 'ai') {
        dragRef.current.mode = 'ai'
        dragRef.current.last = imgPt
        maskStrokesRef.current.push({ points: [imgPt], brushSize })
        onMaskReady(true)
        redraw()
      }
    }

    const onPointerMove = (e: React.PointerEvent) => {
      const mode = dragRef.current.mode
      if (!mode) return

      if (mode === 'pan') {
        const dx = e.clientX - panStartRef.current.x
        const dy = e.clientY - panStartRef.current.y
        setViewTransform(zoomRef.current, {
          x: panStartRef.current.panX + dx,
          y: panStartRef.current.panY + dy,
        })
        return
      }

      const imgPt = screenToImage(e.clientX, e.clientY)
      if (!imgPt || !workRef.current) return

      if (mode === 'crop') {
        const raw = normalizeRect(dragRef.current.start, imgPt)
        cropRectRef.current = clampRectToCanvas(raw, workRef.current.width, workRef.current.height)
        onCropReady(cropRectRef.current.w > 1 && cropRectRef.current.h > 1)
        redraw()
        return
      }

      if (mode === 'erase') {
        eraseStroke(workRef.current, dragRef.current.last, imgPt, brushSize)
        dragRef.current.last = imgPt
        eraseDirtyRef.current = true
        redraw()
        return
      }

      if (mode === 'ai') {
        const strokes = maskStrokesRef.current
        const current = strokes[strokes.length - 1]
        if (current) {
          current.points.push(imgPt)
          redraw()
        }
      }
    }

    const onPointerUp = () => {
      if (dragRef.current.mode === 'erase' && eraseDirtyRef.current) {
        emitHistory()
      }
      dragRef.current.mode = null
      eraseDirtyRef.current = false
    }

    const onDrop = async (e: React.DragEvent) => {
      e.preventDefault()
      const file = e.dataTransfer.files?.[0]
      if (file && file.type.startsWith('image/')) {
        await openFile(file)
      }
    }

    return (
      <div
        className="viewport"
        ref={viewportRef}
        onWheel={onWheel}
        onDragOver={(e) => e.preventDefault()}
        onDrop={onDrop}
      >
        {!hasImage && (
          <div className="empty-state">
            <p className="empty-brand">Asıl</p>
            <h1>Görseli kalite kaybı olmadan düzenle</h1>
            <p className="empty-copy">
              Kırp, sil veya AI ile nesne kaldır — işlemler orijinal çözünürlükte tutulur.
            </p>
            <p className="empty-hint">Bir görsel sürükleyip bırak veya Aç’a tıkla</p>
          </div>
        )}
        <canvas
          ref={viewRef}
          className={`view-canvas${hasImage ? ' is-visible' : ''}`}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerUp}
        />
      </div>
    )
  },
)
