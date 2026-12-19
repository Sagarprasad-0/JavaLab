import { useCallback, useEffect, useState } from 'react'
import { useMatch, useNavigate } from 'react-router-dom'
import { BookOpen, FileCode2, KeyRound, Sparkles, Users } from 'lucide-react'
import Navbar, { JoinModal } from '../components/Navbar.jsx'
import Sidebar from '../components/Sidebar.jsx'
import FileWorkspace from '../components/FileWorkspace.jsx'
import ShareModal from '../components/ShareModal.jsx'
import { Spinner } from '../components/ui.jsx'
import { api } from '../lib/api.js'
import { useToast } from '../lib/toast.jsx'

export default function Workspace() {
  const match = useMatch('/f/:id')
  const fileId = match ? Number(match.params.id) : null
  const nav = useNavigate()
  const toast = useToast()

  const [entries, setEntries] = useState([])
  const [shared, setShared] = useState([])
  const [friends, setFriends] = useState({ friends: [], incoming: [], outgoing: [] })
  const [sidebarOpen, setSidebarOpen] = useState(() => window.innerWidth >= 1024)
  const [file, setFile] = useState(null)
  const [loadingFile, setLoadingFile] = useState(false)
  const [peers, setPeers] = useState([])
  const [shareTarget, setShareTarget] = useState(null)
  const [joinOpen, setJoinOpen] = useState(false)
  const [teamTick, setTeamTick] = useState(0)

  const refresh = useCallback(async () => {
    try {
      const [f, s] = await Promise.all([api.get('/api/files'), api.get('/api/files/shared')])
      setEntries(f.entries)
      setShared(s)
    } catch (e) { toast.error(e.message) }
  }, [toast])
  const refreshFriends = useCallback(async () => {
    try { setFriends(await api.get('/api/friends')) } catch { /* ignore */ }
  }, [])

  useEffect(() => { refresh(); refreshFriends() }, [refresh, refreshFriends])
  useEffect(() => {
    const t = setInterval(() => { refreshFriends(); api.get('/api/files/shared').then(setShared).catch(() => {}) }, 15000)
    return () => clearInterval(t)
  }, [refreshFriends])

  useEffect(() => {
    setFile(null)
    setPeers([])
    if (!fileId) return
    let cancelled = false
    setLoadingFile(true)
    api.get(`/api/files/${fileId}`)
      .then((f) => { if (!cancelled) setFile(f) })
      .catch((e) => { if (!cancelled) { toast.error(e.message); nav('/', { replace: true }) } })
      .finally(() => !cancelled && setLoadingFile(false))
    return () => { cancelled = true }
  }, [fileId, nav, toast])

  const open = (e) => {
    nav(`/f/${e.id}`)
    if (window.innerWidth < 1024) setSidebarOpen(false)
  }
  const gettingStarted = entries.find((e) => !e.folder && e.name === 'WelcomeToJavaLab.ijnb')

  return (
    <div className="h-full flex flex-col">
      <Navbar onToggleSidebar={() => setSidebarOpen((o) => !o)} peers={peers} onOpenTeam={() => setTeamTick((t) => t + 1)} />
      <div className="flex-1 min-h-0 flex">
        <Sidebar
          open={sidebarOpen} onClose={() => setSidebarOpen(false)}
          entries={entries} shared={shared} friends={friends} activeId={fileId}
          onOpen={open} refresh={refresh} refreshFriends={refreshFriends}
          onRenamed={(e) => setFile((f) => (f && f.entry.id === e.id ? { ...f, entry: { ...f.entry, name: e.name } } : f))}
          onDeleted={(ids) => { if (fileId && ids.has(fileId)) nav('/', { replace: true }) }}
          onShare={(e) => setShareTarget({ entry: e, role: 'OWNER' })}
        />
        <main className="flex-1 min-w-0 min-h-0">
          {fileId && file && !loadingFile ? (
            <FileWorkspace key={file.entry.id} file={file} teamTick={teamTick} onPeers={setPeers} onShare={(entry, role) => setShareTarget({ entry, role })} />
          ) : fileId ? (
            <div className="h-full flex items-center justify-center"><Spinner size={28} className="text-coral" /></div>
          ) : (
            <Welcome onOpenStarter={gettingStarted ? () => open(gettingStarted) : null} onJoin={() => setJoinOpen(true)} onSidebar={() => setSidebarOpen(true)} />
          )}
        </main>
      </div>
      <ShareModal open={!!shareTarget} onClose={() => setShareTarget(null)} entry={shareTarget?.entry} role={shareTarget?.role} friends={friends} />
      <JoinModal open={joinOpen} onClose={() => setJoinOpen(false)} />
    </div>
  )
}

function Welcome({ onOpenStarter, onJoin, onSidebar }) {
  const cards = [
    { icon: <BookOpen size={22} />, tone: 'bg-coral/15 text-coral', title: 'Open the sample notebook', text: 'WelcomeToJavaLab.ijnb shows stateful cells, collections and Markdown.', action: onOpenStarter, label: 'Open notebook' },
    { icon: <FileCode2 size={22} />, tone: 'bg-sky/15 text-sky', title: 'Create something new', text: 'Use the Files tab to add a notebook, a Java file, or a folder.', action: onSidebar, label: 'Show files' },
    { icon: <KeyRound size={22} />, tone: 'bg-mint/15 text-mint-dark dark:text-mint', title: 'Join a teammate', text: 'Got a join code or QR link? Jump straight into their file.', action: onJoin, label: 'Join with code' },
    { icon: <Users size={22} />, tone: 'bg-sun/20 text-sun-dark dark:text-sun', title: 'Add friends', text: 'Share files with friends as editors or viewers — and see who is online.', action: onSidebar, label: 'Open sidebar' },
  ]
  return (
    <div className="h-full overflow-y-auto">
      <div className="max-w-3xl mx-auto px-5 py-10 sm:py-16">
        <div className="text-center mb-10">
          <div className="mx-auto h-16 w-16 rounded-3xl bg-coral text-white flex items-center justify-center shadow-card floaty mb-4"><Sparkles size={30} /></div>
          <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight">Good to see you ☀️</h1>
          <p className="text-muted mt-2">Pick a file from the sidebar, or start with one of these.</p>
        </div>
        <div className="grid sm:grid-cols-2 gap-4">
          {cards.map((c) => (
            <button key={c.title} disabled={!c.action} onClick={c.action} className="card p-5 text-left hover:-translate-y-0.5 hover:shadow-pop transition disabled:opacity-60">
              <span className={`h-11 w-11 rounded-2xl flex items-center justify-center mb-3 ${c.tone}`}>{c.icon}</span>
              <h3 className="font-extrabold">{c.title}</h3>
              <p className="text-sm text-muted mt-1 leading-relaxed">{c.text}</p>
              <span className="inline-block mt-3 text-sm font-bold text-sky">{c.label} →</span>
            </button>
          ))}
        </div>
      </div>
    </div>
  )
}
