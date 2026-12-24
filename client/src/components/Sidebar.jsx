import { useMemo, useState } from 'react';
import { Check, Copy, LogOut, Search, Shield, UserPlus, Wifi, WifiOff } from 'lucide-react';

function getInitials(name = '') {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() || '')
    .join('') || '?';
}

function formatSidebarTime(value) {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';

  const now = new Date();
  const isToday = date.toDateString() === now.toDateString();
  if (isToday) {
    return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  }
  return date.toLocaleDateString([], { month: 'short', day: 'numeric' });
}

export default function Sidebar({
  user,
  conversations,
  activeConversationId,
  onlineUserIds,
  typingByConv,
  socketConnected,
  onSelectConversation,
  onOpenConnect,
  onLogout,
  hiddenOnMobile,
}) {
  const [search, setSearch] = useState('');
  const [copied, setCopied] = useState(false);

  const filteredConversations = useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!query) return conversations;
    return conversations.filter((conv) => {
      const peerName = conv.peer?.name?.toLowerCase() || '';
      const peerId = conv.peer?.uniqueId || '';
      return peerName.includes(query) || peerId.includes(query);
    });
  }, [conversations, search]);

  async function handleCopyId() {
    try {
      await navigator.clipboard.writeText(user.uniqueId);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Fallback ignored if clipboard permissions are blocked.
    }
  }

  return (
    <aside className={`sidebar ${hiddenOnMobile ? 'mobile-hidden' : ''}`}>
      <div className="sidebar-topbar">
        <div className="brand-lockup">
          <div className="brand-mark">
            <Shield size={17} />
          </div>
          <div>
            <span className="brand-title">CipherID</span>
            <span className={`socket-pill ${socketConnected ? 'online' : 'offline'}`}>
              {socketConnected ? <Wifi size={11} /> : <WifiOff size={11} />}
              {socketConnected ? 'Live' : 'Connecting'}
            </span>
          </div>
        </div>

        <button
          type="button"
          className="icon-btn"
          onClick={onLogout}
          title="Log out"
          aria-label="Log out"
        >
          <LogOut size={17} />
        </button>
      </div>

      <div className="identity-card">
        <div className="identity-row">
          <div className="avatar self">{getInitials(user.name)}</div>
          <div className="identity-meta">
            <span className="identity-name">{user.name}</span>
            <span className="identity-caption">Private Account (No Phone)</span>
          </div>
        </div>

        <div className="unique-id-box">
          <div>
            <span className="unique-id-label">Your 5-Digit Unique ID</span>
            <div className="unique-id-value" data-testid="my-unique-id">
              {user.uniqueId}
            </div>
          </div>
          <button
            type="button"
            className="copy-id-btn"
            onClick={handleCopyId}
            title="Copy your 5-digit ID"
          >
            {copied ? <Check size={15} /> : <Copy size={15} />}
            <span>{copied ? 'Copied' : 'Copy'}</span>
          </button>
        </div>

        <button
          type="button"
          className="btn-primary full-width connect-trigger"
          onClick={onOpenConnect}
        >
          <UserPlus size={17} />
          <span>Connect</span>
        </button>
      </div>

      <div className="search-wrap">
        <Search size={15} className="search-icon" />
        <input
          type="search"
          placeholder="Search name or 5-digit ID..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          aria-label="Filter conversations"
        />
      </div>

      <div className="conversation-list" role="list">
        {filteredConversations.length === 0 ? (
          <div className="sidebar-empty">
            <p>
              {conversations.length === 0
                ? 'No connections yet. Click Connect and enter someone’s 5-digit ID to start talking.'
                : 'No chats match your search.'}
            </p>
          </div>
        ) : (
          filteredConversations.map((conv) => {
            const peer = conv.peer || {};
            const isActive = conv.id === activeConversationId;
            const isOnline = Boolean(peer.id && onlineUserIds.has(peer.id));
            const isTyping = Boolean(typingByConv[conv.id]);

            return (
              <button
                key={conv.id}
                type="button"
                role="listitem"
                className={`conversation-item ${isActive ? 'active' : ''}`}
                onClick={() => onSelectConversation(conv.id)}
              >
                <div className="avatar-wrap">
                  <div className="avatar">{getInitials(peer.name)}</div>
                  <span
                    className={`presence-dot ${isOnline ? 'online' : ''}`}
                    title={isOnline ? 'Online' : 'Offline'}
                  />
                </div>

                <div className="conversation-body">
                  <div className="conversation-top">
                    <span className="peer-name">{peer.name || 'Unknown User'}</span>
                    <span className="conv-time">{formatSidebarTime(conv.lastMessageAt)}</span>
                  </div>

                  <div className="conversation-bottom">
                    <span className={`conv-preview ${isTyping ? 'typing' : ''}`}>
                      {isTyping
                        ? 'typing...'
                        : conv.lastMessageText || `Connected with #${peer.uniqueId}`}
                    </span>

                    <div className="conv-badges">
                      <span className="id-chip">#{peer.uniqueId}</span>
                      {conv.unreadCount > 0 && (
                        <span className="unread-badge">{conv.unreadCount}</span>
                      )}
                    </div>
                  </div>
                </div>
              </button>
            );
          })
        )}
      </div>
    </aside>
  );
}
