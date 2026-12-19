import { Fragment, useMemo, useRef, useState } from 'react'
import {
  ChevronDown, ChevronRight, Download, FileCode, FileText, Folder, FolderOpen, FolderPlus, FilePlus2, FileCode2,
  FolderInput, MoreVertical, Pencil, Share2, Trash2, Upload, Home,
} from 'lucide-react'
import { ConfirmModal, EmptyState, Menu, Modal, PromptModal, Spinner } from './ui.jsx'
import { api } from '../lib/api.js'
import { useToast } from '../lib/toast.jsx'

function buildTree(entries) {
  const kids = new Map()
  entries.forEach((e) => {
    const k = e.parentId ?? 'root'
    if (!kids.has(k)) kids.set(k, [])
    kids.get(k).push(e)
  })
  kids.forEach((l) => l.sort((a, b) => (a.folder === b.folder ? a.name.localeCompare(b.name) : a.folder ? -1 : 1)))
  return kids
}

function descendants(entries, id) {
  const out = new Set([id])
  let grew = true
  while (grew) {
    grew = false
    entries.forEach((e) => { if (e.parentId != null && out.has(e.parentId) && !out.has(e.id)) { out.add(e.id); grew = true } })
  }
  return out
}

export default function FilesPanel({ entries, activeId, onOpen, refresh, onRenamed, onDeleted, onShare }) {
  const toast = useToast()
  const [open, setOpen] = useState(() => new Set())
  const [selected, setSelected] = useState(null) // selected folder id (create target)
  const [dialog, setDialog] = useState(null) // {kind, entry?}
  const [busy, setBusy] = useState(false)
  const fileInput = useRef(null)
  const kids = useMemo(() => buildTree(entries), [entries])
  const selectedEntry = entries.find((e) => e.id === selected)

  const toggle = (id) => setOpen((s) => { const n = new Set(s); n.has(id) ? n.delete(id) : n.add(id); return n })

  const create = async (name) => {
    const type = dialog.kind
    try {
      const e = await api.post('/api/files', { parentId: selected, name, type })
      toast.success(type === 'folder' ? `Folder "${e.name}" created` : `Created ${e.name}`)
      if (selected != null) setOpen((s) => new Set(s).add(selected))
      setDialog(null)
      await refresh()
      if (!e.folder) onOpen(e)
    } catch (err) { toast.error(err.message) }
  }

  const rename = async (name) => {
    try {
      const e = await api.put(`/api/files/${dialog.entry.id}/rename`, { name })
      toast.success('Renamed')
      setDialog(null)
      await refresh()
      onRenamed(e)
    } catch (err) { toast.error(err.message) }
  }

  const move = async (parentId) => {
    setBusy(true)
    try {
      await api.put(`/api/files/${dialog.entry.id}/move`, { parentId })
      toast.success(`Moved ${dialog.entry.name}`)
      if (parentId != null) setOpen((s) => new Set(s).add(parentId))
      setDialog(null)
      await refresh()
    } catch (err) { toast.error(err.message) } finally { setBusy(false) }
  }

  const remove = async () => {
    setBusy(true)
    try {
      const ids = descendants(entries, dialog.entry.id)
      await api.del(`/api/files/${dialog.entry.id}`)
      toast.success(`Deleted ${dialog.entry.name}`)
      setDialog(null)
      if (ids.has(selected)) setSelected(null)
      await refresh()
      onDeleted(ids)
    } catch (err) { toast.error(err.message) } finally { setBusy(false) }
  }

  const upload = async (fileList) => {
    let last = null
    for (const f of fileList) {
      const form = new FormData()
      form.append('file', f)
      if (selected != null) form.append('parentId', selected)
      try { last = await api.upload('/api/files/upload', form); toast.success(`Imported ${last.name}`) }
      catch (err) { toast.error(`${f.name}: ${err.message}`) }
    }
    if (fileInput.current) fileInput.current.value = ''
    await refresh()
    if (selected != null) setOpen((s) => new Set(s).add(selected))
    if (last && fileList.length === 1) onOpen(last)
  }

  const download = async (e) => {
    try { await api.download(`/api/files/${e.id}/download`, e.name); toast.success(`Downloading ${e.name}`) }
    catch (err) { toast.error(err.message) }
  }

  const renderRow = (e, depth) => {
    const isOpen = open.has(e.id)
    const active = activeId === e.id
    const sel = selected === e.id
    return (
      <Fragment key={e.id}>
        <div
          className={`group flex items-center gap-1 rounded-lg pr-1 cursor-pointer transition ${
            active ? 'bg-coral/10 text-coral-dark dark:text-coral font-bold' : sel ? 'bg-sky/10' : 'hover:bg-soft'
          }`}
          style={{ paddingLeft: 6 + depth * 14 }}
          onClick={() => { if (e.folder) { toggle(e.id); setSelected(e.id) } else onOpen(e) }}
        >
          <span className="w-4 shrink-0 text-muted">{e.folder ? (isOpen ? <ChevronDown size={14} /> : <ChevronRight size={14} />) : null}</span>
          {e.folder ? (
            isOpen ? <FolderOpen size={17} className="text-sun shrink-0" /> : <Folder size={17} className="text-sun shrink-0" />
          ) : e.type === 'ijnb' ? (
            <FileText size={17} className="text-coral shrink-0" />
          ) : (
            <FileCode size={17} className="text-sky shrink-0" />
          )}
          <span className="flex-1 truncate py-2 pl-1 text-[13.5px] font-semibold">{e.name}</span>
          <Menu
            trigger={<span className="btn-icon lg:opacity-0 group-hover:opacity-100 focus:opacity-100" role="button" aria-label="Actions"><MoreVertical size={15} /></span>}
            items={[
              { label: 'Rename', icon: <Pencil size={15} />, onClick: () => setDialog({ kind: 'rename', entry: e }) },
              { label: 'Move to…', icon: <FolderInput size={15} />, onClick: () => setDialog({ kind: 'move', entry: e }) },
              !e.folder && { label: 'Share', icon: <Share2 size={15} />, onClick: () => onShare(e) },
              !e.folder && { label: 'Download', icon: <Download size={15} />, onClick: () => download(e) },
              { divider: true },
              { label: 'Delete', icon: <Trash2 size={15} />, danger: true, onClick: () => setDialog({ kind: 'delete', entry: e }) },
            ]}
          />
        </div>
        {e.folder && isOpen && (kids.get(e.id) || []).map((c) => renderRow(c, depth + 1))}
        {e.folder && isOpen && !(kids.get(e.id) || []).length && (
          <p className="text-xs text-muted py-1" style={{ paddingLeft: 42 + depth * 14 }}>Empty folder</p>
        )}
      </Fragment>
    )
  }

  const folders = entries.filter((e) => e.folder)
  const blocked = dialog?.kind === 'move' ? descendants(entries, dialog.entry.id) : new Set()

  return (
    <div className="flex flex-col h-full min-h-0">
      <div className="p-3 pb-2 grid grid-cols-4 gap-1.5">
        <ToolBtn label="Folder" onClick={() => setDialog({ kind: 'folder' })} icon={<FolderPlus size={17} className="text-sun" />} />
        <ToolBtn label="Notebook" onClick={() => setDialog({ kind: 'ijnb' })} icon={<FilePlus2 size={17} className="text-coral" />} />
        <ToolBtn label="Java" onClick={() => setDialog({ kind: 'java' })} icon={<FileCode2 size={17} className="text-sky" />} />
        <ToolBtn label="Import" onClick={() => fileInput.current?.click()} icon={<Upload size={17} className="text-mint" />} />
        <input ref={fileInput} type="file" accept=".ijnb,.java" multiple hidden onChange={(e) => e.target.files.length && upload([...e.target.files])} />
      </div>
      <div className="px-3 pb-2 text-[11px] font-bold text-muted flex items-center gap-1">
        New items go in:
        <button className="inline-flex items-center gap-1 rounded-md bg-soft px-1.5 py-0.5 hover:bg-line" onClick={() => setSelected(null)}>
          {selectedEntry ? <><Folder size={11} /> {selectedEntry.name}</> : <><Home size={11} /> root</>}
        </button>
      </div>
      <div className="flex-1 overflow-y-auto px-2 pb-4">
        {entries.length === 0 ? (
          <EmptyState icon={<FilePlus2 size={26} />} title="Your workspace is empty">Create a notebook or a Java file with the buttons above, or import an existing .ijnb / .java file.</EmptyState>
        ) : (
          (kids.get('root') || []).map((e) => renderRow(e, 0))
        )}
      </div>

      <PromptModal
        open={['folder', 'ijnb', 'java'].includes(dialog?.kind)}
        onClose={() => setDialog(null)}
        onSubmit={create}
        title={dialog?.kind === 'folder' ? 'New folder' : dialog?.kind === 'ijnb' ? 'New Java Notebook' : 'New Java file'}
        label={dialog?.kind === 'folder' ? 'Folder name' : `File name (.${dialog?.kind} is added for you)`}
        placeholder={dialog?.kind === 'folder' ? 'My Project' : dialog?.kind === 'ijnb' ? 'Experiments' : 'Main'}
      />
      <PromptModal open={dialog?.kind === 'rename'} onClose={() => setDialog(null)} onSubmit={rename} title="Rename" label="New name" initial={dialog?.entry?.name} submitLabel="Rename" />
      <ConfirmModal
        open={dialog?.kind === 'delete'}
        onClose={() => setDialog(null)}
        onConfirm={remove}
        busy={busy}
        danger
        title={`Delete ${dialog?.entry?.folder ? 'folder' : 'file'}?`}
        confirmLabel="Delete forever"
        message={`"${dialog?.entry?.name}" ${dialog?.entry?.folder ? 'and everything inside it ' : ''}will be permanently deleted, including its version history and share links. This can't be undone.`}
      />
      <Modal open={dialog?.kind === 'move'} onClose={() => setDialog(null)} title={`Move "${dialog?.entry?.name}"`} icon={<FolderInput size={20} className="text-sun" />} width="max-w-sm">
        <div className="space-y-1">
          <button className="w-full flex items-center gap-2 rounded-xl px-3 py-2 text-sm font-bold hover:bg-soft border border-line" disabled={busy} onClick={() => move(null)}>
            <Home size={16} /> Workspace root
          </button>
          {folders.filter((f) => !blocked.has(f.id)).map((f) => (
            <button key={f.id} disabled={busy} className="w-full flex items-center gap-2 rounded-xl px-3 py-2 text-sm font-semibold hover:bg-soft border border-line" onClick={() => move(f.id)}>
              <Folder size={16} className="text-sun" /> <span className="truncate">{pathOf(entries, f)}</span>
            </button>
          ))}
          {busy && <div className="flex justify-center py-2"><Spinner /></div>}
        </div>
      </Modal>
    </div>
  )
}

function pathOf(entries, f) {
  const parts = [f.name]
  let cur = f
  while (cur.parentId != null) {
    cur = entries.find((e) => e.id === cur.parentId)
    if (!cur) break
    parts.unshift(cur.name)
  }
  return parts.join(' / ')
}

function ToolBtn({ icon, label, onClick }) {
  return (
    <button onClick={onClick} className="flex flex-col items-center gap-1 rounded-xl border border-line bg-card py-2 text-[11px] font-bold hover:bg-soft hover:-translate-y-px active:scale-95 transition">
      {icon}
      {label}
    </button>
  )
}
