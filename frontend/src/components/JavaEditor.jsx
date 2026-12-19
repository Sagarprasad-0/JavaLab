import { forwardRef, useImperativeHandle, useRef, useState } from 'react'
import { ChevronDown, ChevronUp, Eraser, Loader2, Play, Terminal } from 'lucide-react'
import CodeEditor from './CodeEditor.jsx'
import CellOutput from './CellOutput.jsx'
import { api } from '../lib/api.js'
import { javaResultToOutputs } from '../lib/notebook.js'
import { useToast } from '../lib/toast.jsx'

const JavaEditor = forwardRef(function JavaEditor({ doc, awareness, canEdit, dark, file, onAi }, ref) {
  const toast = useToast()
  const ytext = doc.getText('code')
  const [outputs, setOutputs] = useState(null)
  const [running, setRunning] = useState(false)
  const [height, setHeight] = useState(240)
  const [open, setOpen] = useState(true)
  const wrap = useRef(null)

  const run = async () => {
    if (!canEdit || running) return
    setRunning(true)
    setOpen(true)
    try {
      const res = await api.post('/api/run/java', { code: ytext.toString() })
      setOutputs(javaResultToOutputs(res))
      if (res.status === 'ok') toast.success(`Finished in ${res.durationMs} ms`)
    } catch (e) {
      setOutputs([{ output_type: 'error', ename: 'RunnerError', evalue: e.message, traceback: [], errors: [] }])
    } finally { setRunning(false) }
  }

  useImperativeHandle(ref, () => ({
    applyToCell(_id, code) { doc.transact(() => { ytext.delete(0, ytext.length); ytext.insert(0, code) }); return true },
    insertCell(code) { doc.transact(() => { ytext.delete(0, ytext.length); ytext.insert(0, code) }); return null },
    getActiveCellId: () => null,
    getCellCode: () => ytext.toString(),
    contextFor: () => '',
    run,
  }))

  const startDrag = (e) => {
    e.preventDefault()
    const startY = e.clientY
    const startH = height
    const max = (wrap.current?.clientHeight || 600) - 140
    const move = (ev) => setHeight(Math.max(90, Math.min(max, startH + (startY - ev.clientY))))
    const up = () => { window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up) }
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', up)
  }

  return (
    <div ref={wrap} className="flex flex-col h-full min-h-0">
      <div className="shrink-0 flex items-center gap-2 px-3 sm:px-4 py-2 border-b border-line bg-card/70 overflow-x-auto">
        <button className="btn-primary !py-1.5" onClick={run} disabled={!canEdit || running}>
          {running ? <Loader2 size={15} className="animate-spin" /> : <Play size={15} fill="currentColor" />} Run Java File
        </button>
        <span className="text-xs text-muted font-semibold hidden sm:inline">Shift+Enter to run · compiled with javac · 15s time limit</span>
      </div>

      <div className="flex-1 min-h-0 code-full bg-card overflow-hidden">
        <CodeEditor ytext={ytext} awareness={awareness} readOnly={!canEdit} dark={dark} onRun={run} />
      </div>

      {/* console */}
      <div className="shrink-0 border-t border-line bg-canvas flex flex-col" style={{ height: open ? height : 40 }}>
        {open && <div className="h-1.5 -mt-0.5 cursor-row-resize hover:bg-sky/40 touch-none" onPointerDown={startDrag} />}
        <div className="flex items-center gap-2 px-3 h-9 shrink-0 text-xs font-extrabold text-muted">
          <Terminal size={14} /> CONSOLE
          {running && <span className="flex items-center gap-1 text-coral"><Loader2 size={12} className="animate-spin" /> running…</span>}
          <span className="flex-1" />
          {outputs && <button className="hover:text-ink flex items-center gap-1" onClick={() => setOutputs(null)}><Eraser size={13} /> Clear</button>}
          <button className="btn-icon !p-1" onClick={() => setOpen((o) => !o)} aria-label="Toggle console">{open ? <ChevronDown size={16} /> : <ChevronUp size={16} />}</button>
        </div>
        {open && (
          <div className="flex-1 min-h-0 overflow-auto px-3 pb-3">
            {outputs ? (
              <CellOutput
                outputs={outputs}
                canEdit={canEdit}
                collapsible={false}
                title="Output"
                onAi={(mode, error) => onAi({ mode, kind: 'file', cellId: null, code: ytext.toString(), error, context: '' })}
              />
            ) : (
              <p className="text-sm text-muted py-2">Press <b>Run Java File</b> to compile and run. Output, errors and exit status appear here.</p>
            )}
          </div>
        )}
      </div>
    </div>
  )
})

export default JavaEditor
