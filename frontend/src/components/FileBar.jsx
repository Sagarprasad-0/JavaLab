import { AlertTriangle, Check, CloudOff, Download, Eye, FileCode, FileText, GitCommit, History, Radio, Save, Share2, Sparkles, Users } from 'lucide-react'
import { Badge, Spinner, roleLabel, roleTone } from './ui.jsx'

function SavePill({ status, onRetry }) {
  const map = {
    saved: ['bg-mint/15 text-mint-dark dark:text-mint', <Check size={12} />, 'Saved'],
    saving: ['bg-sky/15 text-sky-dark dark:text-sky', <Spinner size={12} />, 'Saving...'],
    unsaved: ['bg-sun/20 text-sun-dark dark:text-sun', <span className="h-1.5 w-1.5 rounded-full bg-current" />, 'Unsaved changes'],
    error: ['bg-red-500/15 text-red-500', <AlertTriangle size={12} />, 'Save failed — retry'],
    readonly: ['bg-soft text-muted', <Eye size={12} />, 'View only'],
  }
  const [cls, icon, text] = map[status] || map.saved
  return (
    <button className={`chip ${cls} shrink-0`} onClick={status === 'error' ? onRetry : undefined} aria-live="polite">{icon}{text}</button>
  )
}

export default function FileBar({ entry, role, canEdit, saveStatus, onSave, onCommit, onHistory, onShare, onTeam, onAi, onDownload, drawer, liveStatus, peerCount }) {
  const tool = (id, label, icon, onClick, extra = '') => (
    <button className={`btn-ghost !py-1.5 !px-2.5 ${drawer === id ? '!border-sky !bg-sky/10' : ''} ${extra}`} onClick={onClick} title={label}>
      {icon}<span className="hidden md:inline">{label}</span>
    </button>
  )
  return (
    <div className="shrink-0 border-b border-line bg-card px-3 sm:px-4 py-2 flex items-center gap-2 overflow-x-auto">
      <div className="flex items-center gap-2 min-w-0 mr-auto">
        {entry.type === 'ijnb' ? <FileText size={20} className="text-coral shrink-0" /> : <FileCode size={20} className="text-sky shrink-0" />}
        <h1 className="font-extrabold truncate max-w-[40vw] sm:max-w-xs" title={entry.name}>{entry.name}</h1>
        <Badge tone={roleTone[role]} className="hidden sm:inline-flex">{roleLabel[role]}</Badge>
        <SavePill status={saveStatus} onRetry={onSave} />
        <span className={`chip shrink-0 hidden lg:inline-flex ${liveStatus === 'connected' ? 'bg-mint/15 text-mint-dark dark:text-mint' : 'bg-soft text-muted'}`}>
          {liveStatus === 'connected' ? <Radio size={12} /> : <CloudOff size={12} />}
          {liveStatus === 'connected' ? 'Live sync' : liveStatus === 'offline' ? 'Solo mode' : 'Connecting…'}
        </span>
      </div>
      <button className="btn-ghost !py-1.5 !px-2.5" disabled={!canEdit} onClick={onSave} title="Save (Ctrl/Cmd+S)"><Save size={16} /><span className="hidden md:inline">Save</span></button>
      <button className="btn-ghost !py-1.5 !px-2.5 !border-sun/50" disabled={!canEdit} onClick={onCommit} title={canEdit ? 'Commit' : 'View-only access'}><GitCommit size={16} className="text-sun" /><span className="hidden md:inline">Commit</span></button>
      {tool('history', 'History', <History size={16} />, onHistory)}
      <button className="btn-ghost !py-1.5 !px-2.5 !border-sky/50" onClick={onShare}><Share2 size={16} className="text-sky" /><span className="hidden md:inline">Share</span></button>
      {tool('team', `Team${peerCount > 1 ? ` (${peerCount})` : ''}`, <Users size={16} />, onTeam)}
      {tool('ai', 'AI', <Sparkles size={16} className="text-coral" />, onAi)}
      <button className="btn-icon" onClick={onDownload} title="Download file" aria-label="Download"><Download size={17} /></button>
    </div>
  )
}
