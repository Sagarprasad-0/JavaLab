import { useState } from 'react'
import ReactMarkdown from 'react-markdown'
import { ArrowDown, ArrowUp, GripVertical, Pencil, Trash2 } from 'lucide-react'
import CodeEditor from './CodeEditor.jsx'

export default function MarkdownCell({ cell, index, total, active, canEdit, dark, awareness, autoEdit, onFocus, onDelete, onMove, dragProps }) {
  const ytext = cell.get('source')
  const text = ytext.toString()
  const [editing, setEditing] = useState(!!autoEdit && canEdit)

  return (
    <div
      className={`group/cell relative rounded-2xl border bg-card transition-shadow ${active ? 'border-sky/60 shadow-card ring-2 ring-sky/10' : 'border-line hover:shadow-card'}`}
      {...dragProps.container}
    >
      <div className="flex">
        <div className="w-12 sm:w-14 shrink-0 flex justify-center pt-3 border-r border-line/70">
          <span className="text-[10px] font-extrabold tracking-wider text-sun-dark dark:text-sun bg-sun/15 rounded-md px-1.5 py-0.5 h-fit">MD</span>
        </div>
        <div className="flex-1 min-w-0 p-3" onDoubleClick={() => canEdit && !editing && setEditing(true)}>
          {editing ? (
            <div className="rounded-xl bg-soft/60 border border-line">
              <CodeEditor ytext={ytext} awareness={awareness} readOnly={!canEdit} dark={dark} lang="markdown" autoFocus onRun={() => setEditing(false)} onBlur={() => setEditing(false)} onFocus={onFocus} />
              <p className="text-[11px] text-muted px-3 pb-1.5">Shift+Enter or click away to preview</p>
            </div>
          ) : text.trim() ? (
            <div className="md" title={canEdit ? 'Double-click to edit' : undefined}><ReactMarkdown>{text}</ReactMarkdown></div>
          ) : (
            <p className="text-sm text-muted italic">Empty markdown cell — double-click to edit.</p>
          )}
        </div>
        <div className="shrink-0 flex flex-col items-center gap-0.5 p-1 sm:opacity-0 group-hover/cell:opacity-100 focus-within:opacity-100 transition">
          <span className="btn-icon cursor-grab hidden sm:inline-flex" {...dragProps.handle} title="Drag to reorder"><GripVertical size={15} /></span>
          <button className="btn-icon" disabled={!canEdit} onClick={() => setEditing((e) => !e)} title="Edit"><Pencil size={15} /></button>
          <button className="btn-icon" disabled={!canEdit || index === 0} onClick={() => onMove(-1)} title="Move up"><ArrowUp size={15} /></button>
          <button className="btn-icon" disabled={!canEdit || index === total - 1} onClick={() => onMove(1)} title="Move down"><ArrowDown size={15} /></button>
          <button className="btn-icon hover:!text-red-500" disabled={!canEdit} onClick={onDelete} title="Delete cell"><Trash2 size={15} /></button>
        </div>
      </div>
    </div>
  )
}
