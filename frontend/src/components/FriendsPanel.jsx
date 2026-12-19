import { useState } from 'react'
import { Check, Copy, Search, UserMinus, UserPlus, Users, X } from 'lucide-react'
import { Avatar, Badge, EmptyState, Spinner, copyText } from './ui.jsx'
import { useAuth } from '../lib/auth.jsx'
import { useToast } from '../lib/toast.jsx'
import { api } from '../lib/api.js'

export default function FriendsPanel({ data, refresh }) {
  const { user } = useAuth()
  const toast = useToast()
  const [q, setQ] = useState('')
  const [results, setResults] = useState(null)
  const [busy, setBusy] = useState(false)

  const search = async (e) => {
    e?.preventDefault()
    if (q.trim().length < 2) return toast.info('Type at least 2 characters of a username, or a friend code')
    setBusy(true)
    try { setResults(await api.get(`/api/users/search?q=${encodeURIComponent(q.trim())}`)) }
    catch (err) { toast.error(err.message) }
    finally { setBusy(false) }
  }
  const act = async (fn, okMsg) => {
    try { const r = await fn(); toast.success(okMsg || r?.message || 'Done'); await refresh(); if (results) search() }
    catch (err) { toast.error(err.message) }
  }
  const request = (u) => act(() => api.post('/api/friends/request', { userId: u.id }))

  return (
    <div className="p-3 space-y-4">
      <button
        className="w-full flex items-center justify-between gap-2 rounded-xl border border-dashed border-sky/50 bg-sky/5 px-3 py-2 text-left hover:bg-sky/10 transition"
        onClick={() => { copyText(user.friendCode); toast.success('Friend code copied — send it to a friend!') }}
      >
        <span>
          <span className="block text-[11px] font-bold text-muted">YOUR FRIEND CODE</span>
          <span className="font-mono font-bold tracking-widest text-sky">{user.friendCode}</span>
        </span>
        <Copy size={16} className="text-sky" />
      </button>

      <form onSubmit={search} className="flex gap-2">
        <div className="relative flex-1">
          <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
          <input className="input !pl-9" placeholder="Username or friend code" value={q} onChange={(e) => { setQ(e.target.value); if (!e.target.value) setResults(null) }} />
        </div>
        <button className="btn-primary !px-3" disabled={busy} aria-label="Search">{busy ? <Spinner /> : <Search size={16} />}</button>
      </form>

      {results && (
        <Section title="Search results">
          {results.length === 0 && <p className="text-sm text-muted px-1">No one found. Double-check the spelling or code.</p>}
          {results.map((u) => (
            <Row key={u.id} user={u}>
              {u.relation === 'none' && <button className="btn-primary !py-1 !px-2.5 text-xs" onClick={() => request(u)}><UserPlus size={14} /> Add</button>}
              {u.relation === 'outgoing' && <Badge>Requested</Badge>}
              {u.relation === 'friend' && <Badge tone="mint">Friends</Badge>}
              {u.relation === 'self' && <Badge>You</Badge>}
              {u.relation === 'incoming' && <Badge tone="sky">Wants to connect</Badge>}
            </Row>
          ))}
        </Section>
      )}

      {data.incoming.length > 0 && (
        <Section title={`Requests (${data.incoming.length})`}>
          {data.incoming.map((r) => (
            <Row key={r.id} user={r.user}>
              <button className="btn !p-1.5 bg-mint text-white hover:bg-mint-dark" aria-label="Accept" onClick={() => act(() => api.post(`/api/friends/${r.id}/accept`), `You and ${r.user.username} are friends!`)}><Check size={15} /></button>
              <button className="btn-soft !p-1.5" aria-label="Decline" onClick={() => act(() => api.post(`/api/friends/${r.id}/decline`), 'Request declined')}><X size={15} /></button>
            </Row>
          ))}
        </Section>
      )}

      <Section title={`Friends (${data.friends.length})`}>
        {data.friends.length === 0 && (
          <EmptyState icon={<Users size={26} />} title="No friends yet">
            Search for a username or paste a friend code above, then share notebooks with them in one click.
          </EmptyState>
        )}
        {data.friends.map((f) => (
          <Row key={f.id} user={f.user} status>
            <button className="btn-icon" title="Remove friend" onClick={() => act(() => api.del(`/api/friends/${f.user.id}`), `Removed ${f.user.username}`)}><UserMinus size={15} /></button>
          </Row>
        ))}
      </Section>

      {data.outgoing.length > 0 && (
        <Section title="Sent requests">
          {data.outgoing.map((r) => (
            <Row key={r.id} user={r.user}>
              <button className="btn-soft !py-1 !px-2 text-xs" onClick={() => act(() => api.post(`/api/friends/${r.id}/decline`), 'Request cancelled')}>Cancel</button>
            </Row>
          ))}
        </Section>
      )}
    </div>
  )
}

function Section({ title, children }) {
  return (
    <div>
      <h4 className="text-[11px] font-extrabold tracking-wider text-muted uppercase mb-1.5 px-1">{title}</h4>
      <div className="space-y-1">{children}</div>
    </div>
  )
}

function Row({ user, children, status }) {
  return (
    <div className="flex items-center gap-2.5 rounded-xl px-2 py-1.5 hover:bg-soft transition">
      <Avatar user={user} size={34} online={status ? user.online : undefined} />
      <div className="flex-1 min-w-0">
        <p className="font-bold text-sm truncate">{user.username}</p>
        {status && (
          <p className={`text-[11px] font-bold ${user.online ? 'text-mint-dark dark:text-mint' : 'text-muted'}`}>{user.online ? '● Online' : '○ Offline'}</p>
        )}
      </div>
      {children}
    </div>
  )
}
