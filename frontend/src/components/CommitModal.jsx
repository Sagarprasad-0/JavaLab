import { useEffect, useMemo, useState } from 'react'
import { GitCommit, Minus, Plus } from 'lucide-react'
import { Modal, Spinner } from './ui.jsx'
import { api } from '../lib/api.js'
import { summarize } from '../lib/diffUtil.js'
import { useToast } from '../lib/toast.jsx'

export default function CommitModal({ open, onClose, entry, getContent, onCommitted }) {
  const toast = useToast()
  const [head, setHead] = useState(undefined)
  const [content, setContent] = useState('')
  const [message, setMessage] = useState('')
  const [tag, setTag] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    if (!open) return
    setMessage('')
    setTag('')
    setHead(undefined)
    setContent(getContent())
    api.get(`/api/files/${entry.id}/versions`)
      .then(async (list) => setHead(list[0] ? (await api.get(`/api/files/${entry.id}/versions/${list[0].id}`)) : null))
      .catch(() => setHead(null))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open])

  const sum = useMemo(() => (head === undefined ? null : summarize(entry.type, head?.content || '', content)), [head, content, entry.type])

  const submit = async (e) => {
    e?.preventDefault()
    if (!message.trim()) return toast.error('Please write a commit message')
    setBusy(true)
    try {
      const v = await api.post(`/api/files/${entry.id}/versions`, { message, tag, content: getContent() })
      toast.success(`Committed v${v.number} (${v.hash})`)
      onCommitted?.()
      onClose()
    } catch (err) { toast.error(err.message) } finally { setBusy(false) }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Commit changes"
      icon={<GitCommit size={20} className="text-sun" />}
      footer={
        <>
          <button className="btn-ghost" onClick={onClose}>Cancel</button>
          <button className="btn bg-sun text-white hover:bg-sun-dark" disabled={busy || !message.trim()} onClick={submit}>{busy ? <Spinner /> : <GitCommit size={16} />} Commit</button>
        </>
      }
    >
      <form onSubmit={submit} className="space-y-4">
        <div className="rounded-xl bg-soft p-3 text-sm">
          <p className="text-[11px] font-extrabold text-muted tracking-wider mb-1.5">WHAT CHANGED SINCE {head ? `v${head.number}` : 'THE LAST COMMIT'}</p>
          {!sum ? <Spinner className="text-sun" /> : (
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 font-bold">
              <span className="flex items-center gap-1 text-mint-dark dark:text-mint"><Plus size={14} /> {sum.added} lines added</span>
              <span className="flex items-center gap-1 text-red-500"><Minus size={14} /> {sum.removed} lines removed</span>
              {sum.cells && <span className="text-muted font-semibold">· cells: +{sum.cells.added} / −{sum.cells.removed} / ~{sum.cells.modified} edited</span>}
              {sum.added + sum.removed === 0 && <span className="text-muted font-semibold">No changes since the last commit</span>}
            </div>
          )}
        </div>
        <label className="block">
          <span className="block text-xs font-bold text-muted mb-1.5">Commit message <span className="text-coral">*</span></span>
          <input className="input" autoFocus value={message} onChange={(e) => setMessage(e.target.value)} placeholder="e.g. Add sorting examples" maxLength={200} />
        </label>
        <label className="block">
          <span className="block text-xs font-bold text-muted mb-1.5">Tag (optional)</span>
          <input className="input" value={tag} onChange={(e) => setTag(e.target.value)} placeholder="v1.0, working-fix…" maxLength={40} />
        </label>
      </form>
    </Modal>
  )
}
