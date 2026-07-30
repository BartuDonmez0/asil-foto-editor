import { useCallback, useRef, useState } from 'react'
import { BrushControls } from './components/BrushControls'
import { EditorCanvas, type EditorHandle } from './components/EditorCanvas'
import { Toolbar } from './components/Toolbar'
import type { ExportFormat, Tool } from './lib/types'
import './App.css'

function App() {
  const editorRef = useRef<EditorHandle>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)

  const [tool, setTool] = useState<Tool>('pan')
  const [brushSize, setBrushSize] = useState(28)
  const [exportFormat, setExportFormat] = useState<ExportFormat>('png')
  const [hasImage, setHasImage] = useState(false)
  const [meta, setMeta] = useState<{ width: number; height: number } | null>(null)
  const [canUndo, setCanUndo] = useState(false)
  const [canRedo, setCanRedo] = useState(false)
  const [canApplyCrop, setCanApplyCrop] = useState(false)
  const [canApplyAi, setCanApplyAi] = useState(false)
  const [aiBusy, setAiBusy] = useState(false)
  const [status, setStatus] = useState<string | null>(null)

  const openPicker = () => fileInputRef.current?.click()

  const onFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (file) await editorRef.current?.openFile(file)
    e.target.value = ''
  }

  const onImageChange = useCallback(
    (next: boolean, nextMeta: { width: number; height: number } | null) => {
      setHasImage(next)
      setMeta(nextMeta)
    },
    [],
  )

  return (
    <div className="app">
      <Toolbar
        tool={tool}
        onToolChange={setTool}
        hasImage={hasImage}
        canUndo={canUndo}
        canRedo={canRedo}
        canApplyCrop={canApplyCrop}
        canApplyAi={canApplyAi}
        aiBusy={aiBusy}
        exportFormat={exportFormat}
        onExportFormatChange={setExportFormat}
        onOpen={openPicker}
        onUndo={() => editorRef.current?.undo()}
        onRedo={() => editorRef.current?.redo()}
        onApplyCrop={() => editorRef.current?.applyCrop()}
        onApplyAi={() => void editorRef.current?.applyAi()}
        onClearMask={() => editorRef.current?.clearMask()}
        onDownload={() => void editorRef.current?.download(exportFormat)}
      />

      <div className="workspace">
        <BrushControls
          visible={hasImage && (tool === 'erase' || tool === 'ai')}
          brushSize={brushSize}
          onBrushSizeChange={setBrushSize}
          label={tool === 'ai' ? 'Maske fırçası' : 'Silgi boyutu'}
        />

        <EditorCanvas
          ref={editorRef}
          tool={tool}
          brushSize={brushSize}
          onHistoryChange={({ canUndo: u, canRedo: r }) => {
            setCanUndo(u)
            setCanRedo(r)
          }}
          onImageChange={onImageChange}
          onCropReady={setCanApplyCrop}
          onMaskReady={setCanApplyAi}
          onStatus={setStatus}
          onAiBusy={setAiBusy}
        />
      </div>

      <footer className="status-bar">
        <span>{meta ? `${meta.width} × ${meta.height} px` : 'Görsel yok'}</span>
        <span>{status ?? 'Orijinal pikseller korunur · varsayılan kayıt PNG'}</span>
      </footer>

      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        hidden
        onChange={onFile}
      />
    </div>
  )
}

export default App
