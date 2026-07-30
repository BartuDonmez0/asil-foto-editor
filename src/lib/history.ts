const MAX_STEPS = 20

export interface HistorySnapshot {
  width: number
  height: number
  data: ImageData
}

export class ImageHistory {
  private undoStack: HistorySnapshot[] = []
  private redoStack: HistorySnapshot[] = []

  get canUndo() {
    return this.undoStack.length > 0
  }

  get canRedo() {
    return this.redoStack.length > 0
  }

  push(canvas: HTMLCanvasElement) {
    const ctx = canvas.getContext('2d', { willReadFrequently: true })
    if (!ctx) return
    const data = ctx.getImageData(0, 0, canvas.width, canvas.height)
    this.undoStack.push({ width: canvas.width, height: canvas.height, data })
    if (this.undoStack.length > MAX_STEPS) this.undoStack.shift()
    this.redoStack = []
  }

  undo(canvas: HTMLCanvasElement): boolean {
    if (!this.canUndo) return false
    const ctx = canvas.getContext('2d', { willReadFrequently: true })
    if (!ctx) return false

    const current: HistorySnapshot = {
      width: canvas.width,
      height: canvas.height,
      data: ctx.getImageData(0, 0, canvas.width, canvas.height),
    }
    this.redoStack.push(current)

    const prev = this.undoStack.pop()!
    canvas.width = prev.width
    canvas.height = prev.height
    const nextCtx = canvas.getContext('2d', { willReadFrequently: true })
    nextCtx?.putImageData(prev.data, 0, 0)
    return true
  }

  redo(canvas: HTMLCanvasElement): boolean {
    if (!this.canRedo) return false
    const ctx = canvas.getContext('2d', { willReadFrequently: true })
    if (!ctx) return false

    const current: HistorySnapshot = {
      width: canvas.width,
      height: canvas.height,
      data: ctx.getImageData(0, 0, canvas.width, canvas.height),
    }
    this.undoStack.push(current)

    const next = this.redoStack.pop()!
    canvas.width = next.width
    canvas.height = next.height
    const nextCtx = canvas.getContext('2d', { willReadFrequently: true })
    nextCtx?.putImageData(next.data, 0, 0)
    return true
  }

  clear() {
    this.undoStack = []
    this.redoStack = []
  }
}
