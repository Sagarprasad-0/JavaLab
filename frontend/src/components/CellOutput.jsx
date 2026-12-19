import { useState } from 'react'
import { AlertOctagon, Bug, ChevronDown, ChevronRight, Sparkles, Terminal, X, Clock } from 'lucide-react'
import { errorToText } from '../lib/notebook.js'

/** Renders nbformat-style outputs: streams, return values and red error cards with "Fix with AI". */
export default function CellOutput({ outputs, canEdit, onClear, onAi, collapsible = true, title = 'Output' }) {
  const [collapsed, setCollapsed] = useState(false)
  const shown = (outputs || []).filter((o) => o.output_type !== 'meta')
  const meta = (outputs || []).find((o) => o.output_type === 'meta')
  if (!shown.length && !meta) return null

  return (
    <div className="mt-2 rounded-xl border border-line bg-soft/60 overflow-hidden">
      <div className="flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-bold text-muted border-b border-line/70">
        {collapsible ? (
          <button className="flex items-center gap-1 hover:text-ink" onClick={() => setCollapsed((c) => !c)}>
            {collapsed ? <ChevronRight size={13} /> : <ChevronDown size={13} />} <Terminal size={12} /> {title}
          </button>
        ) : (
          <span className="flex items-center gap-1"><Terminal size={12} /> {title}</span>
        )}
        {meta && <span className="flex items-center gap-1 font-medium"><Clock size={11} /> {meta.durationMs} ms</span>}
        <span className="flex-1" />
        {canEdit && onClear && (
          <button className="hover:text-ink flex items-center gap-0.5" onClick={onClear} title="Clear output"><X size={13} /> Clear</button>
        )}
      </div>
      {!collapsed && (
        <div className="p-2.5 space-y-2 text-[13px] font-mono">
          {shown.map((o, i) => {
            if (o.output_type === 'stream') {
              const text = Array.isArray(o.text) ? o.text.join('') : o.text
              return (
                <pre key={i} className={`whitespace-pre overflow-x-auto max-w-full ${o.name === 'stderr' ? 'text-sun-dark dark:text-sun bg-sun/10 rounded-lg p-2' : ''}`}>{text}</pre>
              )
            }
            if (o.output_type === 'execute_result') {
              return (
                <div key={i} className="flex gap-2 items-start overflow-x-auto">
                  <span className="text-mint-dark dark:text-mint font-bold select-none shrink-0">⇒</span>
                  <pre className="whitespace-pre text-mint-dark dark:text-mint font-semibold">{o.data?.['text/plain']}</pre>
                </div>
              )
            }
            if (o.output_type === 'error') {
              return (
                <div key={i} className="rounded-xl border border-red-300/70 dark:border-red-500/40 bg-red-500/10 p-3 space-y-2 font-sans">
                  <div className="flex items-start gap-2">
                    <AlertOctagon size={17} className="text-red-500 mt-0.5 shrink-0" />
                    <div className="min-w-0">
                      <p className="font-extrabold text-red-600 dark:text-red-400 text-sm break-words">{o.ename}</p>
                      {o.evalue && <p className="text-[13px] text-red-700 dark:text-red-300 break-words">{o.evalue}</p>}
                    </div>
                  </div>
                  {(o.errors || []).length > 0 && (
                    <ul className="space-y-1">
                      {o.errors.map((e, j) => (
                        <li key={j} className="flex gap-2 items-start text-xs font-mono">
                          <span className="shrink-0 rounded-md bg-red-500/15 text-red-600 dark:text-red-300 px-1.5 py-0.5 font-bold">line {e.line}</span>
                          <span className="break-words min-w-0">{e.message}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                  {(o.traceback || []).length > 0 && (
                    <pre className="text-[11.5px] text-red-800/80 dark:text-red-200/70 overflow-x-auto whitespace-pre max-h-40">{o.traceback.join('\n')}</pre>
                  )}
                  {onAi && (
                    <div className="flex flex-wrap gap-2 pt-1">
                      <button className="btn-primary !py-1.5 text-xs animate-glow" onClick={() => onAi('fix', errorToText(o))} disabled={!canEdit} title={canEdit ? '' : 'View-only access'}>
                        <Sparkles size={14} /> Fix with AI
                      </button>
                      <button className="btn-ghost !py-1.5 text-xs" onClick={() => onAi('debug', errorToText(o))}><Bug size={14} /> Explain &amp; debug</button>
                    </div>
                  )}
                </div>
              )
            }
            return null
          })}
          {!shown.length && meta && <p className="text-muted font-sans text-xs">Ran successfully with no output.</p>}
        </div>
      )}
    </div>
  )
}
