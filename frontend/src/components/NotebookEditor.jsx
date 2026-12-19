import { forwardRef, useImperativeHandle, useRef, useState } from 'react'
import {
  Code2, Eraser, FileText, Loader2, Play, Plus, RotateCcw, Send, Sparkles, Square, WifiOff, ListVideo,
} from 'lucide-react'
import CodeCell from './CodeCell.jsx'
import MarkdownCell from './MarkdownCell.jsx'
import { ConfirmModal, Spinner } from './ui.jsx'
import { useYCells, makeCellMap, cellFromMap } from '../lib/collab.js'
import { newId, resultToOutputs } from '../lib/notebook.js'
import { useToast } from '../lib/toast.jsx'

const KERNEL_PILL = {
  connecting: ['bg-sun/15 text-sun-dark dark:text-sun', 'Connecting to Java…'],
  idle: ['bg-mint/15 text-mint-dark dark:text-mint', 'Java 17 · Idle'],
  busy: ['bg-coral/15 text-coral-dark dark:text-coral', 'Running…'],
  closed: ['bg-red-500/15 text-red-500', 'Runtime offline · retrying'],
  denied: ['bg-soft text-muted', 'View only'],
}

const NotebookEditor = forwardRef(function NotebookEditor({ doc, awareness, canEdit, dark, kernel, onAi, onQuickAi }, ref) {
  const toast = useToast()
  const cells = useYCells(doc)
  const [running, setRunning] = useState(() => new Set())
  const [activeId, setActiveId] = useState(null)
  const [freshId, setFreshId] = useState(null)
  const [dragFrom, setDragFrom] = useState(null)
  const [dragOver, setDragOver] = useState(null)
  const [runAllBusy, setRunAllBusy] = useState(false)
  const [confirmRestart, setConfirmRestart] = useState(false)
  const [restarting, setRestarting] = useState(false)
  const [quick, setQuick] = useState('')
  const [quickBusy, setQuickBusy] = useState(false)
  const stopAll = useRef(false)
  const arr = doc.getArray('cells')

  const insertCell = (index, type, source = '') => {
    const id = newId()
    arr.insert(Math.min(Math.max(index, 0), arr.length), [makeCellMap({ id, cell_type: type, source, outputs: [], execution_count: null })])
    setFreshId(id)
    setActiveId(id)
    return id
  }
  const deleteCell = (i) => arr.delete(i, 1)
  const moveCell = (from, to) => {
    if (to < 0 || to >= arr.length || from === to) return
    doc.transact(() => {
      const c = cellFromMap(arr.get(from))
      arr.delete(from, 1)
      arr.insert(to, [makeCellMap(c)])
    })
  }

  const contextFor = (cellId) => {
    const out = []
    for (const c of arr.toArray()) {
      if (c.get('id') === cellId) break
      if (c.get('cell_type') === 'code') out.push(c.get('source').toString())
    }
    return out.join('\n\n')
  }

  const runCell = async (ycell) => {
    if (!canEdit) return null
    const id = ycell.get('id')
    if (ycell.get('cell_type') !== 'code') return null
    setRunning((s) => new Set(s).add(id))
    let res
    try {
      res = await kernel.run(id, ycell.get('source').toString())
    } catch (e) {
      res = { status: 'error', ename: 'RuntimeNotAvailable', evalue: e.message, stdout: '', stderr: '' }
    }
    try {
      doc.transact(() => {
        const meta = doc.getMap('meta')
        const n = (meta.get('counter') || 0) + 1
        meta.set('counter', n)
        ycell.set('executionCount', n)
        ycell.set('outputs', resultToOutputs(res, n))
      })
    } catch { /* cell was deleted while running */ }
    setRunning((s) => { const n = new Set(s); n.delete(id); return n })
    return res
  }

  const runAll = async () => {
    stopAll.current = false
    setRunAllBusy(true)
    try {
      for (const c of arr.toArray()) {
        if (stopAll.current) break
        if (c.get('cell_type') !== 'code') continue
        const r = await runCell(c)
        if (r && r.status !== 'ok') { toast.error('Run All stopped: a cell failed'); break }
      }
    } finally { setRunAllBusy(false) }
  }

  const clearOutputs = () => {
    doc.transact(() => arr.toArray().forEach((c) => { if (c.get('cell_type') === 'code') { c.set('outputs', []); c.set('executionCount', null) } }))
    toast.success('All outputs cleared')
  }
  const interrupt = () => { stopAll.current = true; kernel.interrupt(); toast.info('Interrupting execution…') }
  const restart = async () => {
    setRestarting(true)
    try { await kernel.restart(); toast.success('Java runtime restarted — all variables and classes were reset'); setConfirmRestart(false) }
    catch (e) { toast.error(e.message) } finally { setRestarting(false) }
  }

  useImperativeHandle(ref, () => ({
    applyToCell(cellId, code) {
      const c = arr.toArray().find((x) => x.get('id') === cellId)
      if (!c) return false
      const t = c.get('source')
      doc.transact(() => { t.delete(0, t.length); t.insert(0, code) })
      return true
    },
    insertCell(code, afterId) {
      const idx = afterId ? arr.toArray().findIndex((x) => x.get('id') === afterId) + 1 : arr.length
      return insertCell(idx, 'code', code)
    },
    getActiveCellId: () => activeId,
    getCellCode: (cellId) => arr.toArray().find((x) => x.get('id') === cellId)?.get('source').toString() ?? '',
    contextFor,
  }))

  const ask = async (e) => {
    e.preventDefault()
    if (!quick.trim() || quickBusy) return
    setQuickBusy(true)
    try { if (await onQuickAi(quick.trim(), activeId)) setQuick('') } finally { setQuickBusy(false) }
  }

  const dragProps = (i) => ({
    container: {
      onDragOver: (e) => { if (dragFrom !== null) { e.preventDefault(); setDragOver(i) } },
      onDrop: (e) => { e.preventDefault(); if (dragFrom !== null && dragFrom !== i) moveCell(dragFrom, i); setDragFrom(null); setDragOver(null) },
    },
    handle: {
      draggable: canEdit,
      onDragStart: (e) => { setDragFrom(i); e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', String(i)) },
      onDragEnd: () => { setDragFrom(null); setDragOver(null) },
    },
  })

  const [pillCls, pillText] = KERNEL_PILL[kernel.state] || KERNEL_PILL.closed
  const hasCode = cells.some((c) => c.get('cell_type') === 'code')

  return (
    <div className="flex flex-col h-full min-h-0">
      {/* notebook toolbar */}
      <div className="shrink-0 flex items-center gap-2 px-3 sm:px-4 py-2 border-b border-line bg-card/70 overflow-x-auto">
        <button className="btn-primary !py-1.5" disabled={!canEdit || runAllBusy || !hasCode} onClick={runAll}>
          {runAllBusy ? <Loader2 size={15} className="animate-spin" /> : <ListVideo size={16} />} Run All
        </button>
        <button className="btn-ghost !py-1.5" disabled={!canEdit} onClick={clearOutputs}><Eraser size={15} /> Clear Outputs</button>
        <button className="btn-ghost !py-1.5" disabled={!canEdit} onClick={interrupt}><Square size={14} className="text-coral" fill="currentColor" /> Interrupt</button>
        <button className="btn-ghost !py-1.5" disabled={!canEdit} onClick={() => setConfirmRestart(true)}><RotateCcw size={15} /> Restart Runtime</button>
        <span className="flex-1" />
        <span className={`chip ${pillCls} shrink-0`}>
          {kernel.state === 'closed' ? <WifiOff size={12} /> : <span className="h-1.5 w-1.5 rounded-full bg-current" />}
          {pillText}
        </span>
      </div>

      <div className="flex-1 min-h-0 overflow-y-auto">
        <div className="max-w-4xl mx-auto px-3 sm:px-6 py-4 pb-40">
          {cells.length === 0 && (
            <div className="card p-8 text-center space-y-3">
              <div className="mx-auto h-14 w-14 rounded-2xl bg-coral/15 text-coral flex items-center justify-center floaty"><Code2 size={26} /></div>
              <h3 className="font-extrabold text-lg">This notebook is empty</h3>
              <p className="text-sm text-muted">Add a code cell to start writing Java, or a markdown cell for notes.</p>
              {canEdit && (
                <div className="flex justify-center gap-2">
                  <button className="btn-primary" onClick={() => insertCell(0, 'code')}><Plus size={16} /> Code</button>
                  <button className="btn-ghost" onClick={() => insertCell(0, 'markdown')}><Plus size={16} /> Markdown</button>
                </div>
              )}
            </div>
          )}
          {cells.map((c, i) => {
            const id = c.get('id')
            const common = {
              cell: c, index: i, total: cells.length, active: activeId === id, canEdit, dark, awareness,
              onFocus: () => setActiveId(id), onDelete: () => deleteCell(i), onMove: (d) => moveCell(i, i + d), dragProps: dragProps(i),
            }
            return (
              <div key={id}>
                <AddBar canEdit={canEdit} onCode={() => insertCell(i, 'code')} onMarkdown={() => insertCell(i, 'markdown')} />
                <div className={dragOver === i && dragFrom !== i ? 'rounded-2xl ring-2 ring-sky ring-offset-2 ring-offset-canvas' : dragFrom === i ? 'opacity-40' : ''}>
                  {c.get('cell_type') === 'markdown' ? (
                    <MarkdownCell {...common} autoEdit={freshId === id} />
                  ) : (
                    <CodeCell
                      {...common}
                      running={running.has(id)}
                      onRun={() => runCell(c)}
                      onClearOutput={() => c.set('outputs', [])}
                      onAi={(mode, error) => onAi({ mode, kind: 'cell', cellId: id, code: c.get('source').toString(), error, context: contextFor(id) })}
                    />
                  )}
                </div>
              </div>
            )
          })}
          {canEdit && cells.length > 0 && (
            <div className="flex justify-center gap-2 mt-5">
              <button className="btn-ghost" onClick={() => insertCell(cells.length, 'code')}><Plus size={16} className="text-coral" /> Code</button>
              <button className="btn-ghost" onClick={() => insertCell(cells.length, 'markdown')}><Plus size={16} className="text-sun" /> Markdown</button>
            </div>
          )}
        </div>
      </div>

      {/* quick "Ask AI" bar */}
      {canEdit && (
        <form onSubmit={ask} className="shrink-0 border-t border-line bg-card/90 backdrop-blur px-3 sm:px-6 py-2.5 safe-bottom">
          <div className="max-w-4xl mx-auto flex items-center gap-2">
            <span className="hidden sm:flex items-center gap-1 text-xs font-extrabold text-coral shrink-0"><Sparkles size={15} /> Ask AI</span>
            <input className="input" value={quick} onChange={(e) => setQuick(e.target.value)} placeholder="Describe a cell to generate, e.g. “sort the languages by length” ✨" />
            <button className="btn-primary" disabled={quickBusy || !quick.trim()} aria-label="Generate cell">{quickBusy ? <Spinner /> : <Send size={16} />}</button>
          </div>
        </form>
      )}

      <ConfirmModal
        open={confirmRestart}
        onClose={() => setConfirmRestart(false)}
        onConfirm={restart}
        busy={restarting}
        title="Restart Java runtime?"
        confirmLabel="Restart"
        message="All variables, methods, imports and classes declared in earlier cells will be forgotten. Your code and existing outputs are kept. Everyone in this notebook shares the same runtime."
      />
    </div>
  )
})

function AddBar({ canEdit, onCode, onMarkdown }) {
  return (
    <div className="h-7 flex items-center justify-center group/add">
      {canEdit && (
        <div className="flex items-center gap-1.5 w-full opacity-100 sm:opacity-0 group-hover/add:opacity-100 focus-within:opacity-100 transition">
          <span className="h-px flex-1 bg-line" />
          <button className="rounded-full border border-line bg-card px-2.5 py-0.5 text-[11px] font-bold text-muted hover:text-coral hover:border-coral flex items-center gap-1" onClick={onCode}><Plus size={11} /> Code</button>
          <button className="rounded-full border border-line bg-card px-2.5 py-0.5 text-[11px] font-bold text-muted hover:text-sun-dark hover:border-sun flex items-center gap-1" onClick={onMarkdown}><Plus size={11} /> Markdown</button>
          <span className="h-px flex-1 bg-line" />
        </div>
      )}
    </div>
  )
}

export default NotebookEditor
