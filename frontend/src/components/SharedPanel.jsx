import { FileCode, FileText, Inbox } from 'lucide-react'
import { Avatar, Badge, EmptyState, roleLabel, roleTone, timeAgo } from './ui.jsx'

export default function SharedPanel({ items, activeId, onOpen }) {
  if (!items.length)
    return (
      <EmptyState icon={<Inbox size={26} />} title="Nothing shared yet">
        When a friend shares a notebook or Java file with you — or you join with a code — it shows up here.
      </EmptyState>
    )
  return (
    <div className="p-2 space-y-1.5">
      {items.map((f) => (
        <button
          key={f.id}
          onClick={() => onOpen(f)}
          className={`w-full text-left rounded-xl border px-3 py-2.5 transition hover:-translate-y-px hover:shadow-card ${
            activeId === f.id ? 'border-sky bg-sky/5' : 'border-line bg-card'
          }`}
        >
          <div className="flex items-center gap-2">
            {f.type === 'ijnb' ? <FileText size={17} className="text-coral shrink-0" /> : <FileCode size={17} className="text-sky shrink-0" />}
            <span className="font-bold text-sm truncate flex-1">{f.name}</span>
            <Badge tone={roleTone[f.role]}>{roleLabel[f.role]}</Badge>
          </div>
          <div className="flex items-center gap-2 mt-1.5 text-xs text-muted">
            <Avatar user={f.owner} size={18} />
            <span className="font-semibold truncate">{f.owner.username}</span>
            <span className="ml-auto shrink-0">{timeAgo(f.updatedAt)}</span>
          </div>
        </button>
      ))}
    </div>
  )
}
