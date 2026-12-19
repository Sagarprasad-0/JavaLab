import { useCallback, useEffect, useMemo, useState } from 'react'
import { GitCommit, History, RotateCcw, Tag, Plus, Minus } from 'lucide-react'
import { Avatar, Badge, ConfirmModal, EmptyState, Modal, Spinner, timeAgo } from './ui.jsx'
import { api } from '../lib/api.js'
import { summarize } from '../lib/diffUtil.js'
import { useToast } from '../lib/toast.jsx'

/** Flattens jsdiff parts into lines and folds long unchanged stretches (keeps 3 lines of context). */
function collapse(parts) {
  const lines = []
  parts.forEach((p) => p.value.replace(/\n$/, '').split('\n').forEach((text) => lines.push({ t: p.added ? 'add' : p.removed ? 'del' : 'same', text })))
  const keep = lines.map(() => false)
  lines.forEach((l, i) => { if (l.t !== 'same') for (let k = Math.max(0, i - 3); k <= Math.min(lines.length - 1, i + 3); k++) keep[k] = true })
  const out = []
  let gap = 0
  lines.forEach((l, i) => {
    if (keep[i]) { if (gap) out.push({ gap }); gap = 0; out.push(l) } else gap++
  })
  if (gap) out.push({ gap })
  return out
}

export function DiffModal({ version, entry, getContent, canEdit, onClose, onRollback }) {
  const [full, setFull] = useState(null)
  const [confirm, setConfirm] = useState(false)
  const [busy, setBusy] = useState(false)
  const current = useMemo(() => (version ? getContent() : ''), [version]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    setFull(null)
    if (version) api.get(`/api/files/${entry.id}/versions/${version.id}`).then(setFull).catch(() => {})
  }, [version, entry.id])

  const sum = useMemo(() => (full ? summarize(entry.type, full.content, current) : null), [full, current, entry.type])

  const go = async () => {
    setBusy(true)
    try { await onRollback(version); setConfirm(false) } finally { setBusy(false) }
  }

  return (
    <>
      <Modal
        open={!!version}
        onClose={onClose}
        width="max-w-3xl"
        title={version ? `v${version.number} · ${version.message}` : ''}
        icon={<GitCommit size={20} className="text-sun" />}
        footer={
          <>
            <button className="btn-ghost" onClick={onClose}>Close</button>
            <button className="btn-primary" disabled={!canEdit || !full} onClick={() => setConfirm(true)} title={canEdit ? '' : 'View-only access'}>
              <RotateCcw size={15} /> Rollback to this Version
            </button>
          </>
        }
      >
        {!sum || !version ? (
          <div className="flex justify-center py-10"><Spinner size={24} className="text-sun" /></div>
        ) : (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm font-bold">
              <span className="text-muted font-semibold">Version v{version.number} → current file:</span>
              <span className="flex items-center gap-1 text-mint-dark dark:text-mint"><Plus size={14} /> {sum.added} added</span>
              <span className="flex items-center gap-1 text-red-500"><Minus size={14} /> {sum.removed} removed</span>
              {sum.cells && <span className="text-muted font-semibold">cells +{sum.cells.added} / −{sum.cells.removed} / ~{sum.cells.modified}</span>}
            </div>
            {sum.added + sum.removed === 0 ? (
              <p className="rounded-xl bg-mint/10 text-mint-dark dark:text-mint px-3 py-3 text-sm font-semibold">The current file is identical to this version.</p>
            ) : (
              <div className="rounded-xl border border-line overflow-auto max-h-[52vh] font-mono text-[12.5px]">
                {collapse(sum.parts).map((l, i) =>
                  l.gap ? (
                    <div key={i} className="px-3 py-0.5 text-center text-muted/60 bg-soft/60 select-none">⋯ {l.gap} unchanged lines ⋯</div>
                  ) : (
                    <div key={i} className={`flex whitespace-pre px-3 ${l.t === 'add' ? 'diff-add' : l.t === 'del' ? 'diff-del' : ''}`}>
                      <span className={`w-5 shrink-0 select-none font-bold ${l.t === 'add' ? 'text-mint-dark dark:text-mint' : l.t === 'del' ? 'text-red-500' : 'text-muted/50'}`}>{l.t === 'add' ? '+' : l.t === 'del' ? '−' : ' '}</span>
                      <span className={l.t === 'same' ? 'text-muted' : ''}>{l.text || ' '}</span>
                    </div>
                  )
                )}
              </div>
            )}
          </div>
        )}
      </Modal>
      <ConfirmModal
        open={confirm}
        onClose={() => setConfirm(false)}
        onConfirm={go}
        busy={busy}
        title={`Rollback to v${version?.number}?`}
        confirmLabel="Rollback"
        message="The file is restored to this snapshot for everyone who has it open right now. A new commit is recorded automatically, so no history is lost."
      />
    </>
  )
}

export default function HistoryDrawer({ entry, canEdit, getContent, onRolledBack, reloadKey }) {
  const toast = useToast()
  const [list, setList] = useState(null)
  const [selected, setSelected] = useState(null)

  const load = useCallback(() => api.get(`/api/files/${entry.id}/versions`).then(setList).catch((e) => toast.error(e.message)), [entry.id, toast])
  useEffect(() => { load() }, [load, reloadKey])

  const rollback = async (v) => {
    try {
      const r = await api.post(`/api/files/${entry.id}/versions/${v.id}/rollback`)
      onRolledBack(r.content)
      toast.success(`Rolled back to v${v.number}`)
      setSelected(null)
      load()
    } catch (e) { toast.error(e.message) }
  }

  if (!list) return <div className="flex justify-center py-12"><Spinner size={24} className="text-sun" /></div>
  if (!list.length) return <EmptyState icon={<History size={26} />} title="No commits yet">Use the Commit button to save your first snapshot.</EmptyState>

  return (
    <>
      <div className="flex-1 overflow-y-auto p-4">
        <ol className="relative border-l-2 border-line ml-3 space-y-3">
          {list.map((v, i) => (
            <li key={v.id} className="ml-5">
              <span className="absolute -left-[9px] mt-3 h-4 w-4 rounded-full border-[3px] border-card bg-sun" />
              <button onClick={() => setSelected(v)} className="w-full text-left card p-3 hover:-translate-y-px hover:border-sun/60 transition">
                <div className="flex items-center gap-2 flex-wrap">
                  <Badge tone="sun">v{v.number}</Badge>
                  {i === 0 && <Badge tone="mint">latest</Badge>}
                  {v.tag && <Badge tone="sky"><Tag size={10} /> {v.tag}</Badge>}
                  <span className="font-mono text-[11px] text-muted ml-auto">{v.hash}</span>
                </div>
                <p className="font-bold text-sm mt-1.5 break-words">{v.message}</p>
                <div className="flex items-center gap-2 mt-2 text-xs text-muted">
                  <Avatar user={v.author} size={20} />
                  <span className="font-semibold">{v.author.username}</span>
                  <span className="ml-auto" title={new Date(v.createdAt).toLocaleString()}>{timeAgo(v.createdAt)}</span>
                </div>
              </button>
            </li>
          ))}
        </ol>
      </div>
      <DiffModal version={selected} entry={entry} getContent={getContent} canEdit={canEdit} onClose={() => setSelected(null)} onRollback={rollback} />
    </>
  )
}
