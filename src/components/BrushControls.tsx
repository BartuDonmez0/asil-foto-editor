interface BrushControlsProps {
  brushSize: number
  onBrushSizeChange: (size: number) => void
  visible: boolean
  label: string
}

export function BrushControls({
  brushSize,
  onBrushSizeChange,
  visible,
  label,
}: BrushControlsProps) {
  if (!visible) return null

  return (
    <div className="brush-controls">
      <label>
        <span>{label}</span>
        <input
          type="range"
          min={4}
          max={120}
          value={brushSize}
          onChange={(e) => onBrushSizeChange(Number(e.target.value))}
        />
        <em>{brushSize}px</em>
      </label>
    </div>
  )
}
