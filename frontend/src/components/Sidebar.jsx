import { useState } from 'react'
import { FolderTree, Inbox, Users, X } from 'lucide-react'
import { Tabs } from './ui.jsx'
import FilesPanel from './FilesPanel.jsx'
import FriendsPanel from './FriendsPanel.jsx'
import SharedPanel from './SharedPanel.jsx'

export default function Sidebar({ open, onClose, entries, shared, friends, activeId, onOpen, refresh, refreshFriends, onRenamed, onDeleted, onShare }) {
  const [tab, setTab] = useState('files')
  const tabs = [
    { id: 'files', label: 'Files', icon: <FolderTree size={14} /> },
    { id: 'friends', label: 'Friends', icon: <Users size={14} />, count: friends.incoming.length },
    { id: 'shared', label: 'Shared', icon: <Inbox size={14} />, count: 0 },
  ]
  return (
    <>
      {open && <div className="fixed inset-0 z-40 bg-black/40 lg:hidden" onClick={onClose} />}
      <aside
        className={`fixed lg:static inset-y-0 left-0 z-50 lg:z-auto w-[85vw] max-w-[20rem] lg:w-72 shrink-0 flex flex-col bg-card border-r border-line transition-transform duration-200 ${
          open ? 'translate-x-0' : '-translate-x-full lg:hidden'
        }`}
      >
        <div className="flex items-center gap-2 px-3 pt-3 lg:pt-3">
          <Tabs className="flex-1" tabs={tabs} value={tab} onChange={setTab} />
          <button className="btn-icon lg:hidden" onClick={onClose} aria-label="Close sidebar"><X size={18} /></button>
        </div>
        <div className="flex-1 min-h-0 overflow-y-auto mt-2">
          {tab === 'files' && (
            <FilesPanel entries={entries} activeId={activeId} onOpen={onOpen} refresh={refresh} onRenamed={onRenamed} onDeleted={onDeleted} onShare={onShare} />
          )}
          {tab === 'friends' && <FriendsPanel data={friends} refresh={refreshFriends} />}
          {tab === 'shared' && <SharedPanel items={shared} activeId={activeId} onOpen={onOpen} />}
        </div>
      </aside>
    </>
  )
}
