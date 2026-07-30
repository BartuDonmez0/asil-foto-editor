import type { ExportFormat, Tool } from '../lib/types'

interface ToolbarProps {
  tool: Tool
  onToolChange: (tool: Tool) => void
  hasImage: boolean
  canUndo: boolean
  canRedo: boolean
  canApplyCrop: boolean
  canApplyAi: boolean
  aiBusy: boolean
  exportFormat: ExportFormat
  onExportFormatChange: (format: ExportFormat) => void
  onOpen: () => void
  onUndo: () => void
  onRedo: () => void
  onApplyCrop: () => void
  onApplyAi: () => void
  onClearMask: () => void
  onDownload: () => void
}

export function Toolbar({
  tool,
  onToolChange,
  hasImage,
  canUndo,
  canRedo,
  canApplyCrop,
  canApplyAi,
  aiBusy,
  exportFormat,
  onExportFormatChange,
  onOpen,
  onUndo,
  onRedo,
  onApplyCrop,
  onApplyAi,
  onClearMask,
  onDownload,
}: ToolbarProps) {
  return (
    <header className="toolbar">
      <div className="brand-block">
        <p className="brand">Asıl</p>
        <p className="brand-sub">Kayıpsız düzenleme</p>
      </div>

      <div className="toolbar-group">
        <button type="button" className="btn btn-primary" onClick={onOpen}>
          Aç
        </button>
      </div>

      <div className="toolbar-group tools" role="toolbar" aria-label="Araçlar">
        {(
          [
            ['pan', 'Gezdir'],
            ['crop', 'Kırp'],
            ['erase', 'Sil'],
            ['ai', 'AI Sil'],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            className={`btn btn-tool${tool === id ? ' is-active' : ''}`}
            disabled={!hasImage}
            onClick={() => onToolChange(id)}
          >
            {label}
          </button>
        ))}
      </div>

      <div className="toolbar-group">
        <button type="button" className="btn" disabled={!canUndo} onClick={onUndo}>
          Geri al
        </button>
        <button type="button" className="btn" disabled={!canRedo} onClick={onRedo}>
          İleri al
        </button>
      </div>

      <div className="toolbar-group actions">
        {tool === 'crop' && (
          <button
            type="button"
            className="btn btn-accent"
            disabled={!canApplyCrop}
            onClick={onApplyCrop}
          >
            Kırpmayı uygula
          </button>
        )}
        {tool === 'ai' && (
          <>
            <button type="button" className="btn" disabled={!canApplyAi} onClick={onClearMask}>
              Maskeyi temizle
            </button>
            <button
              type="button"
              className="btn btn-accent"
              disabled={!canApplyAi || aiBusy}
              onClick={onApplyAi}
            >
              {aiBusy ? 'AI çalışıyor…' : 'AI ile sil'}
            </button>
          </>
        )}
      </div>

      <div className="toolbar-group export">
        <label className="select-label">
          Format
          <select
            value={exportFormat}
            onChange={(e) => onExportFormatChange(e.target.value as ExportFormat)}
            disabled={!hasImage}
          >
            <option value="png">PNG (kayıpsız)</option>
            <option value="jpeg">JPEG (kalite 100%)</option>
          </select>
        </label>
        <button type="button" className="btn btn-primary" disabled={!hasImage} onClick={onDownload}>
          İndir
        </button>
      </div>
    </header>
  )
}
