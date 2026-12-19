import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { PanelLeft, Moon, Sun, KeyRound, LogOut, Copy, Sparkles } from 'lucide-react'
import { Avatar, Menu, Modal, Spinner, copyText } from './ui.jsx'
import { useAuth } from '../lib/auth.jsx'
import { useTheme } from '../lib/theme.jsx'
import { useToast } from '../lib/toast.jsx'
import { api } from '../lib/api.js'

export function JoinModal({ open, onClose }) {
  const [code, setCode] = useState('')
  const [busy, setBusy] = useState(false)
  const nav = useNavigate()
  const toast = useToast()
  const go = async (e) => {
    e?.preventDefault()
    const clean = code.replace(/[^A-Za-z0-9]/g, '')
    if (clean.length !== 6) return toast.error('Join codes have 6 characters, like JV4-9K2')
    setBusy(true)
    try {
      const r = await api.post(`/api/join/${clean}`)
      toast.success(`Joined "${r.name}" as ${r.role.toLowerCase()}`)
      setCode('')
      onClose()
      nav(`/f/${r.fileId}`)
    } catch (err) {
      toast.error(err.message)
    } finally {
      setBusy(false)
    }
  }
  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Join with code"
      icon={<KeyRound size={20} className="text-sky" />}
      width="max-w-sm"
      footer={<button className="btn-primary" disabled={busy} onClick={go}>{busy && <Spinner />} Join file</button>}
    >
      <form onSubmit={go}>
        <p className="text-sm text-muted mb-3">Got a 6-character code from a teammate? Type it below to open their file instantly.</p>
        <input
          autoFocus
          className="input text-center font-mono text-2xl tracking-[0.3em] uppercase py-3"
          placeholder="JV4-9K2"
          maxLength={7}
          value={code}
          onChange={(e) => {
            const c = e.target.value.replace(/[^A-Za-z0-9]/g, '').toUpperCase().slice(0, 6)
            setCode(c.length > 3 ? c.slice(0, 3) + '-' + c.slice(3) : c)
          }}
        />
      </form>
    </Modal>
  )
}

export default function Navbar({ onToggleSidebar, peers = [], onOpenTeam }) {
  const { user, logout } = useAuth()
  const { dark, toggle } = useTheme()
  const toast = useToast()
  const [joinOpen, setJoinOpen] = useState(false)
  const others = peers.filter((p) => !p.self)

  return (
    <header className="h-14 shrink-0 flex items-center gap-2 px-3 sm:px-4 border-b border-line bg-card/90 backdrop-blur z-30">
      <button className="btn-icon" onClick={onToggleSidebar} aria-label="Toggle sidebar"><PanelLeft size={20} /></button>
      <div className="flex items-center gap-2 mr-1">
        <span className="h-8 w-8 rounded-xl bg-coral flex items-center justify-center text-white shadow-sm"><Sparkles size={17} /></span>
        <span className="font-extrabold tracking-tight hidden sm:inline text-[17px]">JavaLab <span className="text-coral">Studio</span></span>
      </div>

      <div className="flex-1 flex justify-center min-w-0">
        {peers.length > 0 && (
          <button onClick={onOpenTeam} className="flex items-center gap-2 rounded-full border border-line bg-soft/60 pl-1.5 pr-3 py-1 hover:bg-soft transition" title="Open project team">
            <span className="flex -space-x-2">
              {peers.slice(0, 5).map((p) => <Avatar key={p.id} user={{ avatarColor: p.color, avatarEmoji: p.emoji, username: p.name }} size={26} ring />)}
            </span>
            <span className="text-xs font-bold text-muted hidden sm:inline">
              <span className="inline-block h-2 w-2 rounded-full bg-mint mr-1.5 animate-pulse" />
              {others.length === 0 ? 'Just you' : `${others.length + 1} live`}
            </span>
          </button>
        )}
      </div>

      <button className="btn-ghost !px-2.5 sm:!px-3" onClick={() => setJoinOpen(true)}>
        <KeyRound size={16} className="text-sky" /> <span className="hidden sm:inline">Join with Code</span>
      </button>
      <button className="btn-icon" onClick={toggle} aria-label="Toggle dark mode" title={dark ? 'Light mode' : 'Dark mode'}>
        {dark ? <Sun size={19} /> : <Moon size={19} />}
      </button>
      <Menu
        trigger={<button className="rounded-full" aria-label="Account"><Avatar user={user} size={34} /></button>}
        items={[
          { label: `@${user.username}`, disabled: true, icon: <Avatar user={user} size={18} /> },
          { label: `Friend code ${user.friendCode}`, icon: <Copy size={15} />, onClick: () => { copyText(user.friendCode); toast.success('Friend code copied') } },
          { divider: true },
          { label: 'Sign out', icon: <LogOut size={15} />, danger: true, onClick: logout },
        ]}
      />
      <JoinModal open={joinOpen} onClose={() => setJoinOpen(false)} />
    </header>
  )
}
