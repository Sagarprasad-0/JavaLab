import { useEffect, useRef, useState } from 'react'
import ReactMarkdown from 'react-markdown'
import { Bug, Check, Copy, FilePlus2, Send, Sparkles, Wand2, Wrench, AlertTriangle } from 'lucide-react'
import { Spinner, copyText } from './ui.jsx'
import { useToast } from '../lib/toast.jsx'

const MODES = [
  { id: 'generate', label: 'Generate', icon: <Wand2 size={14} /> },
  { id: 'fix', label: 'Fix', icon: <Wrench size={14} /> },
  { id: 'debug', label: 'Debug', icon: <Bug size={14} /> },
]

export default function AiDrawer({ job, kind, canEdit, editorRef, callAi }) {
  const toast = useToast()
  const [thread, setThread] = useState([])
  const [mode, setMode] = useState('generate')
  const [text, setText] = useState('')
  const [target, setTarget] = useState(null) // {cellId, code, context}
  const end = useRef(null)
  const lastJob = useRef(null)

  const push = async (item) => {
    const id = Math.random().toString(36).slice(2)
    setThread((t) => [...t, { ...item, id, loading: true }])
    try {
      const result = await callAi(item)
      setThread((t) => t.map((x) => (x.id === id ? { ...x, loading: false, result } : x)))
    } catch (e) {
      setThread((t) => t.map((x) => (x.id === id ? { ...x, loading: false, result: { ok: false, hint: e.message } } : x)))
    }
  }

  // jobs coming from "Fix with AI" / "Debug" buttons on cells and errors
  useEffect(() => {
    if (!job || lastJob.current === job.nonce) return
    lastJob.current = job.nonce
    setTarget({ cellId: job.cellId, code: job.code, context: job.context })
    setMode(job.mode)
    if (job.mode !== 'generate' || job.instruction) push(job)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [job])

  useEffect(() => { end.current?.scrollIntoView({ behavior: 'smooth' }) }, [thread])

  const send = (e) => {
    e.preventDefault()
    if (mode === 'generate' && !text.trim()) return
    const ed = editorRef.current
    const isFile = kind === 'java'
    const cellId = isFile ? null : mode === 'generate' ? target?.cellId ?? null : target?.cellId ?? ed?.getActiveCellId?.() ?? null
    const code = isFile ? ed?.getCellCode?.(null) ?? '' : cellId ? ed?.getCellCode?.(cellId) ?? '' : ''
    push({ mode, kind: isFile ? 'file' : 'cell', cellId, code, context: ed?.contextFor?.(cellId) || '', error: '', instruction: text.trim() })
    setText('')
  }

  const apply = (item, code) => {
    const ed = editorRef.current
    if (!ed) return
    if (item.kind === 'file' || item.cellId) {
      if (ed.applyToCell(item.cellId, code)) toast.success(item.kind === 'file' ? 'Applied to the file — collaborators see it live' : 'Applied to the cell — collaborators see it live')
      else toast.error('That cell no longer exists')
    } else insertNew(code)
  }
  const insertNew = (code) => { editorRef.current?.insertCell(code, target?.cellId || editorRef.current?.getActiveCellId?.()); toast.success('Inserted as a new cell') }

  return (
    <div className="flex flex-col flex-1 min-h-0">
      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {thread.length === 0 && (
          <div className="text-center py-8 space-y-2">
            <div className="mx-auto h-14 w-14 rounded-2xl bg-coral/15 text-coral flex items-center justify-center floaty"><Sparkles size={26} /></div>
            <h3 className="font-extrabold">Your Java pair-programmer</h3>
            <p className="text-sm text-muted max-w-xs mx-auto leading-relaxed">Describe what you need and I'll write it. Hit <b>Fix with AI</b> on any error card, or use <b>Debug</b> to walk through logic bugs.</p>
          </div>
        )}
        {thread.map((it) => (
          <div key={it.id} className="space-y-2">
            <div className="flex justify-end">
              <div className="rounded-2xl rounded-br-md bg-coral text-white px-3 py-2 text-sm max-w-[90%] break-words">
                <span className="font-extrabold uppercase text-[10px] tracking-wider opacity-80 block">{it.mode}</span>
                {it.instruction || (it.mode === 'fix' ? 'Fix this error' : it.mode === 'debug' ? 'Debug this code' : 'Generate')}
              </div>
            </div>
            <div className="card p-3">
              {it.loading ? (
                <p className="flex items-center gap-2 text-sm text-muted"><Spinner className="text-coral" /> Thinking…</p>
              ) : it.result?.ok ? (
                <>
                  <div className="md text-sm"><ReactMarkdown>{it.result.message}</ReactMarkdown></div>
                  {it.result.code && (
                    <div className="flex flex-wrap gap-2 mt-3 pt-3 border-t border-line">
                      {(it.cellId || it.kind === 'file') && (
                        <button className="btn-primary !py-1.5 text-xs" disabled={!canEdit} onClick={() => apply(it, it.result.code)}>
                          <Check size={14} /> {it.kind === 'file' ? 'Apply to File' : 'Apply to Cell'}
                        </button>
                      )}
                      {kind !== 'java' && (
                        <button className="btn-ghost !py-1.5 text-xs" disabled={!canEdit} onClick={() => insertNew(it.result.code)}><FilePlus2 size={14} /> Insert as new cell</button>
                      )}
                      {kind === 'java' && !it.cellId && it.kind !== 'file' && (
                        <button className="btn-primary !py-1.5 text-xs" disabled={!canEdit} onClick={() => apply({ ...it, kind: 'file' }, it.result.code)}><Check size={14} /> Apply to File</button>
                      )}
                      <button className="btn-ghost !py-1.5 text-xs" onClick={() => { copyText(it.result.code); toast.success('Code copied') }}><Copy size={14} /> Copy</button>
                    </div>
                  )}
                </>
              ) : (
                <div className="flex gap-2 text-sm">
                  <AlertTriangle size={18} className="text-sun shrink-0 mt-0.5" />
                  <p className="whitespace-pre-wrap break-words">{it.result?.hint || 'Something went wrong.'}</p>
                </div>
              )}
            </div>
          </div>
        ))}
        <div ref={end} />
      </div>

      <form onSubmit={send} className="border-t border-line p-3 space-y-2 safe-bottom">
        <div className="flex gap-1.5">
          {MODES.map((m) => (
            <button type="button" key={m.id} onClick={() => setMode(m.id)} className={`flex-1 chip justify-center !py-1.5 !text-xs transition ${mode === m.id ? 'bg-coral text-white' : 'bg-soft text-muted hover:text-ink'}`}>{m.icon}{m.label}</button>
          ))}
        </div>
        <div className="flex gap-2">
          <textarea
            className="input resize-none"
            rows={2}
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) send(e) }}
            placeholder={mode === 'generate' ? 'Ask AI ✨ e.g. “read numbers and print the median”' : mode === 'fix' ? 'Optional: what should the fix do?' : 'Optional: what looks wrong?'}
          />
          <button className="btn-primary self-end" aria-label="Send"><Send size={16} /></button>
        </div>
        {(mode !== 'generate') && <p className="text-[11px] text-muted">Uses the {kind === 'java' ? 'whole file' : 'active cell'} plus earlier cells as context.</p>}
      </form>
    </div>
  )
}
