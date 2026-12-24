import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Check,
  CheckCheck,
  Copy,
  Lock,
  Send,
  ShieldCheck,
  UserPlus,
} from 'lucide-react';

function getInitials(name = '') {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() || '')
    .join('') || '?';
}

function formatDateHeading(value) {
  const date = new Date(value);
  const now = new Date();
  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);

  if (date.toDateString() === now.toDateString()) return 'Today';
  if (date.toDateString() === yesterday.toDateString()) return 'Yesterday';
  return date.toLocaleDateString([], { month: 'short', day: 'numeric', year: 'numeric' });
}

function formatMessageTime(value) {
  return new Date(value).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

export default function ChatWindow({
  user,
  conversation,
  messages,
  loadingMessages,
  isPeerOnline,
  isPeerTyping,
  onBack,
  onOpenConnect,
  onSendMessage,
  onTypingChange,
  hiddenOnMobile,
}) {
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState('');
  const [copiedSelf, setCopiedSelf] = useState(false);
  const feedEndRef = useRef(null);
  const typingTimeoutRef = useRef(null);
  const typingActiveRef = useRef(false);

  useEffect(() => {
    setDraft('');
    setSendError('');
    typingActiveRef.current = false;
    clearTimeout(typingTimeoutRef.current);
  }, [conversation?.id]);

  useEffect(() => {
    feedEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length, isPeerTyping, conversation?.id]);

  useEffect(() => () => clearTimeout(typingTimeoutRef.current), []);

  const groupedMessages = useMemo(() => {
    const items = [];
    let currentDay = '';
    for (const msg of messages) {
      const dayKey = new Date(msg.createdAt).toDateString();
      if (dayKey !== currentDay) {
        currentDay = dayKey;
        items.push({ type: 'date', key: `date-${dayKey}`, label: formatDateHeading(msg.createdAt) });
      }
      items.push({ type: 'message', key: msg.id, message: msg });
    }
    return items;
  }, [messages]);

  async function handleCopySelfId() {
    try {
      await navigator.clipboard.writeText(user.uniqueId);
      setCopiedSelf(true);
      setTimeout(() => setCopiedSelf(false), 1800);
    } catch {
      // Ignore clipboard failures.
    }
  }

  function handleDraftChange(event) {
    const nextValue = event.target.value;
    setDraft(nextValue);
    if (sendError) setSendError('');

    if (!conversation) return;

    if (nextValue.trim() && !typingActiveRef.current) {
      typingActiveRef.current = true;
      onTypingChange(conversation.id, true);
    }

    clearTimeout(typingTimeoutRef.current);
    if (!nextValue.trim() && typingActiveRef.current) {
      typingActiveRef.current = false;
      onTypingChange(conversation.id, false);
      return;
    }

    typingTimeoutRef.current = setTimeout(() => {
      if (typingActiveRef.current) {
        typingActiveRef.current = false;
        onTypingChange(conversation.id, false);
      }
    }, 1500);
  }

  async function submitCurrentMessage() {
    const trimmed = draft.trim();
    if (!trimmed || !conversation || sending) return;

    setSending(true);
    setSendError('');
    if (typingActiveRef.current) {
      typingActiveRef.current = false;
      clearTimeout(typingTimeoutRef.current);
      onTypingChange(conversation.id, false);
    }

    try {
      await onSendMessage(conversation.id, trimmed);
      setDraft('');
    } catch (err) {
      setSendError(err.message || 'Failed to send message');
    } finally {
      setSending(false);
    }
  }

  function handleKeyDown(event) {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault();
      submitCurrentMessage();
    }
  }

  if (!conversation) {
    return (
      <main className={`chat-pane empty-state ${hiddenOnMobile ? 'mobile-hidden' : ''}`}>
        <div className="empty-card">
          <div className="empty-badge">
            <ShieldCheck size={28} />
          </div>
          <h2>Talk without sharing your phone number</h2>
          <p>
            Share your 5-digit Unique ID with someone, or click <strong>Connect</strong> to
            enter their ID and start a private real-time conversation.
          </p>

          <div className="empty-id-pill">
            <span>Your Unique ID</span>
            <strong>{user.uniqueId}</strong>
            <button type="button" className="copy-mini" onClick={handleCopySelfId}>
              {copiedSelf ? <Check size={14} /> : <Copy size={14} />}
              {copiedSelf ? 'Copied' : 'Copy'}
            </button>
          </div>

          <button type="button" className="btn-primary" onClick={onOpenConnect}>
            <UserPlus size={17} />
            <span>Connect with a 5-Digit ID</span>
          </button>
        </div>
      </main>
    );
  }

  const peer = conversation.peer || {};

  return (
    <main className={`chat-pane ${hiddenOnMobile ? 'mobile-hidden' : ''}`}>
      <header className="chat-header">
        <div className="chat-peer">
          <button
            type="button"
            className="icon-btn mobile-back-btn"
            onClick={onBack}
            aria-label="Back to chats"
          >
            <ArrowLeft size={18} />
          </button>

          <div className="avatar-wrap">
            <div className="avatar">{getInitials(peer.name)}</div>
            <span className={`presence-dot ${isPeerOnline ? 'online' : ''}`} />
          </div>

          <div>
            <div className="chat-peer-title">
              <h2>{peer.name}</h2>
              <span className="id-chip large">ID #{peer.uniqueId}</span>
            </div>
            <span className={`chat-peer-status ${isPeerTyping ? 'typing' : ''}`}>
              {isPeerTyping ? 'typing...' : isPeerOnline ? 'Online' : 'Offline'}
            </span>
          </div>
        </div>

        <div className="privacy-pill" title="Phone numbers and emails are never exposed">
          <Lock size={13} />
          <span>No Contact No. Shared</span>
        </div>
      </header>

      <div className="message-feed">
        {loadingMessages ? (
          <div className="feed-status">Loading conversation...</div>
        ) : groupedMessages.length === 0 ? (
          <div className="feed-status">
            <p>
              Connected with <strong>{peer.name}</strong> (#{peer.uniqueId}).
            </p>
            <span>Send a message below — your contact number remains completely private.</span>
          </div>
        ) : (
          groupedMessages.map((item) => {
            if (item.type === 'date') {
              return (
                <div key={item.key} className="date-divider">
                  <span>{item.label}</span>
                </div>
              );
            }

            const msg = item.message;
            const isMine = msg.senderId === user.id;
            const isReadByPeer = Boolean(peer.id && msg.readBy?.includes(peer.id));

            return (
              <div key={item.key} className={`message-row ${isMine ? 'mine' : 'theirs'}`}>
                <div className={`message-bubble ${isMine ? 'mine' : 'theirs'}`}>
                  <p>{msg.text}</p>
                  <div className="message-meta">
                    <span>{formatMessageTime(msg.createdAt)}</span>
                    {isMine &&
                      (isReadByPeer ? (
                        <CheckCheck size={14} className="read-icon read" />
                      ) : (
                        <Check size={14} className="read-icon" />
                      ))}
                  </div>
                </div>
              </div>
            );
          })
        )}

        {isPeerTyping && (
          <div className="message-row theirs">
            <div className="typing-bubble" aria-label="User is typing">
              <span />
              <span />
              <span />
            </div>
          </div>
        )}
        <div ref={feedEndRef} />
      </div>

      {sendError && (
        <div className="composer-error" role="alert">
          {sendError}
        </div>
      )}

      <form
        className="composer"
        onSubmit={(e) => {
          e.preventDefault();
          submitCurrentMessage();
        }}
      >
        <textarea
          rows={1}
          placeholder={`Message ${peer.name} (#${peer.uniqueId})...`}
          value={draft}
          onChange={handleDraftChange}
          onKeyDown={handleKeyDown}
          maxLength={2000}
        />
        <button
          type="submit"
          className="send-btn"
          disabled={!draft.trim() || sending}
          aria-label="Send message"
        >
          <Send size={17} />
        </button>
      </form>
    </main>
  );
}
