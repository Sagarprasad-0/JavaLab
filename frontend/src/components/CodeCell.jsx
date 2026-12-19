import { ArrowDown, ArrowUp, Bug, GripVertical, Loader2, Play, Sparkles, Trash2 } from 'lucide-react'
import CodeEditor from './CodeEditor.jsx'
import CellOutput from './CellOutput.jsx'

export default function CodeCell({
  cell, index, active, running, canEdit, dark, awareness, total,
  onRun, onFocus, onDelete, onMove, onAi, onClearOutput,
  dragProps,
}) {
  const ytext = cell.get('source')
  const count = cell.get('executionCount')
  const outputs = cell.get('outputs') || []

  return (
    <div
      className={`group/cell relative rounded-2xl border bg-card transition-shadow ${active ? 'border-sky/60 shadow-card ring-2 ring-sky/10' : 'border-line hover:shadow-card'}`}
      {...dragProps.container}
    >
      <div className="flex">
        {/* run gutter */}
        <div className="w-12 sm:w-14 shrink-0 flex flex-col items-center pt-2.5 gap-1.5 border-r border-line/70">
          <button
            onClick={onRun}
            disabled={!canEdit || running}
            title={canEdit ? 'Run cell (Shift+Enter)' : 'View-only access'}
            aria-label="Run cell"
            className={`h-9 w-9 sm:h-8 sm:w-8 rounded-full flex items-center justify-center transition active:scale-90 disabled:cursor-not-allowed ${
              running ? 'bg-coral/15 text-coral' : canEdit ? 'bg-coral text-white hover:bg-coral-dark shadow-sm hover:scale-110' : 'bg-soft text-muted'
            }`}
          >
            {running ? <Loader2 size={16} className="animate-spin" /> : <Play size={15} fill="currentColor" />}
          </button>
          <span className="font-mono text-[11px] text-muted select-none">[{running ? '*' : count ?? ' '}]</span>
        </div>

        <div className="flex-1 min-w-0 p-1.5 sm:p-2">
          <div className="min-h-[2.5rem]">
            <CodeEditor ytext={ytext} awareness={awareness} readOnly={!canEdit} dark={dark} onRun={canEdit ? onRun : undefined} onFocus={onFocus} />
          </div>
          <CellOutput outputs={outputs} canEdit={canEdit} onClear={onClearOutput} onAi={(mode, error) => onAi(mode, error)} />
        </div>

        {/* cell tools */}
        <div className="shrink-0 flex flex-col items-center gap-0.5 p-1 sm:opacity-0 group-hover/cell:opacity-100 focus-within:opacity-100 transition">
          <span className="btn-icon cursor-grab active:cursor-grabbing hidden sm:inline-flex" {...dragProps.handle} title="Drag to reorder"><GripVertical size={15} /></span>
          <button className="btn-icon" disabled={!canEdit || index === 0} onClick={() => onMove(-1)} title="Move up"><ArrowUp size={15} /></button>
          <button className="btn-icon" disabled={!canEdit || index === total - 1} onClick={() => onMove(1)} title="Move down"><ArrowDown size={15} /></button>
          <button className="btn-icon hover:!text-sun-dark" onClick={() => onAi('debug')} title="Debug this cell with AI"><Bug size={15} /></button>
          <button className="btn-icon hover:!text-coral" onClick={() => onAi('generate')} title="Ask AI about this cell"><Sparkles size={15} /></button>
          <button className="btn-icon hover:!text-red-500" disabled={!canEdit} onClick={onDelete} title="Delete cell"><Trash2 size={15} /></button>
        </div>
      </div>
    </div>
  )
}
