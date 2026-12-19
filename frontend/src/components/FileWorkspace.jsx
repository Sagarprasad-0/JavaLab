import { useEffect, useRef, useState } from 'react'
import { History, Sparkles, Users } from 'lucide-react'
import FileBar from './FileBar.jsx'
import NotebookEditor from './NotebookEditor.jsx'
import JavaEditor from './JavaEditor.jsx'
import CommitModal from './CommitModal.jsx'
import HistoryDrawer from './HistoryDrawer.jsx'
import TeamDrawer from './TeamDrawer.jsx'
import AiDrawer from './AiDrawer.jsx'
import { Drawer, Spinner } from './ui.jsx'
import { useAuth } from '../lib/auth.jsx'
import { useTheme } from '../lib/theme.jsx'
import { useToast } from '../lib/toast.jsx'
import { api } from '../lib/api.js'
import { replaceDocContent, serializeDoc, useAutosave, useCollab, useKernel } from '../lib/collab.js'

/** Everything for one open file: Yjs room, kernel, editor, drawers and modals. Remounted per file. */
export default function FileWorkspace({ file, teamTick, onPeers, onShare }) {
  const { user } = useAuth()
  const { dark } = useTheme()
  const toast = useToast()
  const entry = file.entry
  const kind = entry.type
  const role = file.role
  const canEdit = role === 'OWNER' || role === 'EDITOR'

  const collab = useCollab(file, user, canEdit)
  const kernel = useKernel(entry.id, kind === 'ijnb' && canEdit)
  const autosave = useAutosave({ doc: collab.doc, provider: collab.provider, kind, fileId: entry.id, canEdit, ready: collab.ready })
  const editorRef = useRef(null)
  const [drawer, setDrawer] = useState(null)
  const [commitOpen, setCommitOpen] = useState(false)
  const [aiJob, setAiJob] = useState(null)
  const [histKey, setHistKey] = useState(0)

  useEffect(() => { onPeers(collab.peers); return () => onPeers([]) }, [collab.peers]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => { if (teamTick) setDrawer('team') }, [teamTick])

  const getContent = () => serializeDoc(collab.doc, kind)

  const save = async () => {
    try { await autosave.saveNow(); toast.success('Saved') } catch (e) { toast.error('Could not save: ' + e.message) }
  }
  const saveRef = useRef(save)
  saveRef.current = save
  useEffect(() => {
    const h = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
        e.preventDefault()
        if (canEdit) saveRef.current()
      }
    }
    window.addEventListener('keydown', h)
    return () => window.removeEventListener('keydown', h)
  }, [canEdit])

  const toggle = (id) => setDrawer((d) => (d === id ? null : id))

  const callAi = (job) => api.post('/api/ai/assist', { mode: job.mode, kind: job.kind, code: job.code, context: job.context, error: job.error, instruction: job.instruction })
  const requestAi = (job) => { setAiJob({ ...job, nonce: Date.now() + Math.random() }); setDrawer('ai') }

  // quick "Ask AI" bar inside notebooks -> generates and inserts a new cell right away
  const quickAi = async (prompt, activeId) => {
    const job = { mode: 'generate', kind: 'cell', cellId: null, code: '', context: editorRef.current?.contextFor?.(null) || '', error: '', instruction: prompt }
    try {
      const r = await callAi(job)
      if (!r.ok) { requestAi(job); toast.error('The AI assistant needs to be configured — see the AI drawer'); return false }
      if (r.code) { editorRef.current.insertCell(r.code, activeId); toast.success('AI added a new cell ✨'); return true }
      toast.info((r.message || 'The AI answered without code.').slice(0, 160))
      return true
    } catch (e) { toast.error(e.message); return false }
  }

  const rolledBack = (content) => {
    replaceDocContent(collab.doc, kind, content)
    autosave.markSaved()
    setHistKey((k) => k + 1)
  }

  const download = async () => {
    try { await api.download(`/api/files/${entry.id}/download`, entry.name); toast.success(`Downloading ${entry.name}`) } catch (e) { toast.error(e.message) }
  }

  return (
    <div className="relative flex flex-col h-full min-h-0 bg-canvas">
      <FileBar
        entry={entry} role={role} canEdit={canEdit} saveStatus={autosave.status} onSave={save}
        onCommit={() => setCommitOpen(true)} onHistory={() => toggle('history')} onShare={() => onShare(entry, role)}
        onTeam={() => toggle('team')} onAi={() => toggle('ai')} onDownload={download} drawer={drawer}
        liveStatus={collab.status} peerCount={collab.peers.length}
      />
      {!canEdit && (
        <div className="shrink-0 bg-sun/15 text-sun-dark dark:text-sun text-xs font-bold px-4 py-1.5 text-center">
          👀 You have view-only access — you can read and follow along live, but not edit, run or commit.
        </div>
      )}
      <div className="flex-1 min-h-0">
        {!collab.ready ? (
          <div className="h-full flex flex-col items-center justify-center gap-3 text-muted">
            <Spinner size={28} className="text-coral" />
            <p className="text-sm font-semibold">Opening {entry.name}…</p>
          </div>
        ) : kind === 'ijnb' ? (
          <NotebookEditor ref={editorRef} doc={collab.doc} awareness={collab.provider.awareness} canEdit={canEdit} dark={dark} kernel={kernel} onAi={requestAi} onQuickAi={quickAi} />
        ) : (
          <JavaEditor ref={editorRef} doc={collab.doc} awareness={collab.provider.awareness} canEdit={canEdit} dark={dark} file={file} onAi={requestAi} />
        )}
      </div>

      <Drawer open={drawer === 'history'} onClose={() => setDrawer(null)} title="Version history" icon={<History size={18} className="text-sun" />}>
        <HistoryDrawer entry={entry} canEdit={canEdit} getContent={getContent} onRolledBack={rolledBack} reloadKey={histKey} />
      </Drawer>
      <Drawer open={drawer === 'team'} onClose={() => setDrawer(null)} title="Project team" icon={<Users size={18} className="text-sky" />}>
        <TeamDrawer entry={entry} role={role} peers={collab.peers} />
      </Drawer>
      <Drawer open={drawer === 'ai'} onClose={() => setDrawer(null)} title="AI Assistant" icon={<Sparkles size={18} className="text-coral" />} width="sm:w-[28rem]">
        <AiDrawer job={aiJob} kind={kind} canEdit={canEdit} editorRef={editorRef} callAi={callAi} />
      </Drawer>

      {collab.ready && (
        <CommitModal open={commitOpen} onClose={() => setCommitOpen(false)} entry={entry} getContent={getContent} onCommitted={() => { autosave.markSaved(); setHistKey((k) => k + 1) }} />
      )}
    </div>
  )
}
