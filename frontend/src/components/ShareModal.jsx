import { useCallback, useEffect, useState } from 'react'
import { QRCodeSVG } from 'qrcode.react'
import { Check, Copy, Link2, QrCode, Share2, ShieldCheck, Trash2, UserPlus, Users } from 'lucide-react'
import { Avatar, Badge, ConfirmModal, EmptyState, Modal, Spinner, Tabs, copyText, roleLabel, roleTone } from './ui.jsx'
import { api } from '../lib/api.js'
import { useToast } from '../lib/toast.jsx'
import { useAuth } from '../lib/auth.jsx'

export function useAccess(fileId, enabled = true) {
  const [data, setData] = useState(null)
  const reload = useCallback(async () => {
    try { setData(await api.get(`/api/files/${fileId}/access`)) } catch { /* ignore */ }
  }, [fileId])
  useEffect(() => { if (enabled) reload() }, [enabled, reload])
  return [data, reload]
}

/** Members table: change role (Editor <-> Viewer) or revoke access. */
export function AccessList({ fileId, access, canManage, reload, onLeft }) {
  const toast = useToast()
  const { user } = useAuth()
  const [revoke, setRevoke] = useState(null)
  if (!access) return <div className="flex justify-center py-8"><Spinner size={22} className="text-sky" /></div>

  const setRole = async (m, role) => {
    try { await api.put(`/api/files/${fileId}/shares/${m.userId}`, { role }); toast.success(`${m.user.username} is now ${role === 'EDITOR' ? 'an editor' : 'a viewer'}`); reload() }
    catch (e) { toast.error(e.message) }
  }
  const doRevoke = async () => {
    try {
      await api.del(`/api/files/${fileId}/shares/${revoke.userId}`)
      toast.success(`Removed ${revoke.user.username}`)
      setRevoke(null)
      reload()
      if (revoke.userId === user.id) onLeft?.()
    } catch (e) { toast.error(e.message) }
  }

  return (
    <div className="space-y-1.5">
      <div className="flex items-center gap-3 rounded-xl border border-line px-3 py-2">
        <Avatar user={access.owner} size={34} online={access.owner.online} />
        <div className="flex-1 min-w-0"><p className="font-bold text-sm truncate">{access.owner.username}</p><p className="text-xs text-muted">Owner</p></div>
        <Badge tone="coral"><ShieldCheck size={11} /> Owner</Badge>
      </div>
      {access.members.length === 0 && (
        <EmptyState icon={<Users size={24} />} title="Just you for now">Share a join code or invite a friend to start collaborating.</EmptyState>
      )}
      {access.members.map((m) => (
        <div key={m.userId} className="flex items-center gap-3 rounded-xl border border-line px-3 py-2">
          <Avatar user={m.user} size={34} online={m.user.online} />
          <div className="flex-1 min-w-0"><p className="font-bold text-sm truncate">{m.user.username}{m.userId === user.id && ' (you)'}</p></div>
          {canManage ? (
            <select className="input !w-auto !py-1 !px-2 text-xs font-bold" value={m.role} onChange={(e) => setRole(m, e.target.value)}>
              <option value="EDITOR">Editor</option>
              <option value="VIEWER">Viewer</option>
            </select>
          ) : (
            <Badge tone={roleTone[m.role]}>{roleLabel[m.role]}</Badge>
          )}
          {(canManage || m.userId === user.id) && (
            <button className="btn-icon hover:!text-red-500" title={canManage ? 'Revoke access' : 'Leave'} onClick={() => setRevoke(m)}><Trash2 size={16} /></button>
          )}
        </div>
      ))}
      <ConfirmModal
        open={!!revoke}
        onClose={() => setRevoke(null)}
        onConfirm={doRevoke}
        danger
        title={revoke?.userId === user.id ? 'Leave this file?' : 'Revoke access?'}
        confirmLabel={revoke?.userId === user.id ? 'Leave' : 'Revoke'}
        message={revoke ? `${revoke.user.username} will immediately lose access to this file.` : ''}
      />
    </div>
  )
}

export default function ShareModal({ open, onClose, entry, role, friends }) {
  const toast = useToast()
  const isOwner = role === 'OWNER'
  const [tab, setTab] = useState(isOwner ? 'qr' : 'access')
  const [perm, setPerm] = useState('EDITOR')
  const [code, setCode] = useState(null)
  const [copied, setCopied] = useState(null)
  const [inviteRole, setInviteRole] = useState('EDITOR')
  const [access, reload] = useAccess(entry?.id, open && !!entry)

  useEffect(() => { if (open) setTab(isOwner ? 'qr' : 'access') }, [open, isOwner])
  useEffect(() => {
    if (!open || !entry || !isOwner || tab !== 'qr') return
    setCode(null)
    api.get(`/api/files/${entry.id}/join-code?role=${perm}`).then(setCode).catch((e) => toast.error(e.message))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, entry?.id, perm, tab, isOwner])

  if (!entry) return null
  const url = code ? `${window.location.origin}/join/${code.code}` : ''
  const copy = async (what, text) => { await copyText(text); setCopied(what); toast.success(`${what === 'code' ? 'Join code' : 'Link'} copied`); setTimeout(() => setCopied(null), 1500) }
  const memberIds = new Map((access?.members || []).map((m) => [m.userId, m.role]))

  const invite = async (f) => {
    try { await api.post(`/api/files/${entry.id}/shares`, { userId: f.user.id, role: inviteRole }); toast.success(`${f.user.username} can now ${inviteRole === 'EDITOR' ? 'edit' : 'view'} ${entry.name}`); reload() }
    catch (e) { toast.error(e.message) }
  }

  const tabs = [
    isOwner && { id: 'qr', label: 'QR & Code', icon: <QrCode size={14} /> },
    isOwner && { id: 'friends', label: 'Invite Friends', icon: <UserPlus size={14} /> },
    { id: 'access', label: 'Access List', icon: <Users size={14} />, count: 0 },
  ].filter(Boolean)

  return (
    <Modal open={open} onClose={onClose} title={`Share “${entry.name}”`} icon={<Share2 size={20} className="text-sky" />} width="max-w-lg">
      <Tabs tabs={tabs} value={tab} onChange={setTab} className="mb-4" />

      {tab === 'qr' && (
        <div className="space-y-4">
          <div className="flex rounded-xl bg-soft p-1 gap-1">
            {[['EDITOR', 'Can Edit'], ['VIEWER', 'View Only']].map(([v, l]) => (
              <button key={v} onClick={() => setPerm(v)} className={`flex-1 rounded-lg py-1.5 text-sm font-bold transition ${perm === v ? 'bg-card shadow-sm text-sky' : 'text-muted'}`}>{l}</button>
            ))}
          </div>
          {!code ? (
            <div className="flex justify-center py-12"><Spinner size={24} className="text-sky" /></div>
          ) : (
            <div className="flex flex-col sm:flex-row items-center gap-5">
              <div className="rounded-2xl bg-white p-3 border border-line shadow-card shrink-0"><QRCodeSVG value={url} size={168} fgColor="#1f1b16" bgColor="#ffffff" level="M" /></div>
              <div className="flex-1 w-full min-w-0 space-y-3 text-center sm:text-left">
                <div>
                  <p className="text-[11px] font-extrabold text-muted tracking-wider">JOIN CODE</p>
                  <div className="flex items-center justify-center sm:justify-start gap-2">
                    <span className="font-mono text-3xl font-extrabold tracking-[0.18em] text-sky">{code.display}</span>
                    <button className="btn-icon" aria-label="Copy code" onClick={() => copy('code', code.display)}>{copied === 'code' ? <Check size={18} className="text-mint" /> : <Copy size={18} />}</button>
                  </div>
                </div>
                <div>
                  <p className="text-[11px] font-extrabold text-muted tracking-wider mb-1">LINK</p>
                  <div className="flex gap-1.5">
                    <input readOnly className="input !py-1.5 font-mono text-xs" value={url} onFocus={(e) => e.target.select()} />
                    <button className="btn-ghost !px-2.5" aria-label="Copy link" onClick={() => copy('link', url)}>{copied === 'link' ? <Check size={16} className="text-mint" /> : <Link2 size={16} />}</button>
                  </div>
                </div>
                <p className="text-xs text-muted">Anyone who scans or opens this joins as <b>{perm === 'EDITOR' ? 'an editor' : 'a viewer'}</b> (after signing in).</p>
              </div>
            </div>
          )}
        </div>
      )}

      {tab === 'friends' && (
        <div className="space-y-3">
          <div className="flex items-center gap-2 text-sm">
            <span className="font-bold text-muted">Invite as</span>
            <select className="input !w-auto !py-1 text-sm font-bold" value={inviteRole} onChange={(e) => setInviteRole(e.target.value)}>
              <option value="EDITOR">Editor</option>
              <option value="VIEWER">Viewer</option>
            </select>
          </div>
          {friends.friends.length === 0 ? (
            <EmptyState icon={<Users size={24} />} title="No friends to invite yet">Add friends from the Friends tab in the sidebar — or share the QR code / join code instead.</EmptyState>
          ) : (
            <div className="space-y-1.5">
              {friends.friends.map((f) => {
                const current = memberIds.get(f.user.id)
                return (
                  <div key={f.id} className="flex items-center gap-3 rounded-xl border border-line px-3 py-2">
                    <Avatar user={f.user} size={34} online={f.user.online} />
                    <div className="flex-1 min-w-0"><p className="font-bold text-sm truncate">{f.user.username}</p><p className="text-xs text-muted">{f.user.online ? 'Online' : 'Offline'}</p></div>
                    {current ? (
                      current === inviteRole ? <Badge tone="mint"><Check size={11} /> {roleLabel[current]}</Badge>
                        : <button className="btn-soft !py-1 text-xs" onClick={() => invite(f)}>Make {roleLabel[inviteRole]}</button>
                    ) : (
                      <button className="btn-primary !py-1.5 text-xs" onClick={() => invite(f)}><UserPlus size={14} /> Invite</button>
                    )}
                  </div>
                )
              })}
            </div>
          )}
        </div>
      )}

      {tab === 'access' && <AccessList fileId={entry.id} access={access} canManage={isOwner} reload={reload} onLeft={onClose} />}
    </Modal>
  )
}
