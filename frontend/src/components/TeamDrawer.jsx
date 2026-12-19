import { Eye, Pencil } from 'lucide-react'
import { Avatar, Badge } from './ui.jsx'
import { AccessList, useAccess } from './ShareModal.jsx'

export default function TeamDrawer({ entry, role, peers }) {
  const [access, reload] = useAccess(entry.id)
  return (
    <div className="flex-1 overflow-y-auto p-4 space-y-5">
      <section>
        <h4 className="text-[11px] font-extrabold tracking-wider text-muted uppercase mb-2">Here right now ({peers.length})</h4>
        <div className="space-y-1.5">
          {peers.map((p) => (
            <div key={p.id} className="flex items-center gap-3 rounded-xl bg-soft/70 px-3 py-2">
              <Avatar user={{ avatarColor: p.color, avatarEmoji: p.emoji, username: p.name }} size={32} />
              <span className="font-bold text-sm flex-1 truncate">{p.name.replace(' (viewing)', '')}{p.self && ' (you)'}</span>
              {p.name.includes('(viewing)') ? <Badge><Eye size={11} /> viewing</Badge> : <Badge tone="mint"><Pencil size={11} /> editing</Badge>}
            </div>
          ))}
          {peers.length === 0 && <p className="text-sm text-muted">Live sync isn't connected.</p>}
        </div>
      </section>
      <section>
        <h4 className="text-[11px] font-extrabold tracking-wider text-muted uppercase mb-2">Project team</h4>
        <AccessList fileId={entry.id} access={access} canManage={role === 'OWNER'} reload={reload} />
        {role !== 'OWNER' && <p className="text-xs text-muted mt-2">Only the owner can change roles or revoke access.</p>}
      </section>
    </div>
  )
}
