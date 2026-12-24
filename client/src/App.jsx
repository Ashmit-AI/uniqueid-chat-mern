import { useCallback, useEffect, useRef, useState } from 'react';
import { apiRequest } from './api/client.js';
import AuthScreen from './components/AuthScreen.jsx';
import ChatWindow from './components/ChatWindow.jsx';
import ConnectModal from './components/ConnectModal.jsx';
import Sidebar from './components/Sidebar.jsx';
import { useAuth } from './context/AuthContext.jsx';
import { useSocket } from './hooks/useSocket.js';

function upsertConversation(list, incoming) {
  const withoutOld = list.filter((item) => item.id !== incoming.id);
  return [incoming, ...withoutOld].sort(
    (a, b) => new Date(b.lastMessageAt || 0) - new Date(a.lastMessageAt || 0)
  );
}

export default function App() {
  const { user, token, initializing, logout } = useAuth();
  const [conversations, setConversations] = useState([]);
  const [activeConversationId, setActiveConversationId] = useState('');
  const [messages, setMessages] = useState([]);
  const [loadingMessages, setLoadingMessages] = useState(false);
  const [typingByConv, setTypingByConv] = useState({});
  const [connectOpen, setConnectOpen] = useState(false);

  const activeConversationIdRef = useRef('');
  activeConversationIdRef.current = activeConversationId;

  const { socketRef, connected, onlineUserIds } = useSocket(token, {
    onConversationNew: ({ conversation }) => {
      if (!conversation) return;
      setConversations((prev) => upsertConversation(prev, conversation));
    },
    onMessageNew: ({ message, conversation }) => {
      if (!message) return;
      const isCurrent = message.conversationId === activeConversationIdRef.current;

      if (conversation) {
        const normalizedConv = isCurrent ? { ...conversation, unreadCount: 0 } : conversation;
        setConversations((prev) => upsertConversation(prev, normalizedConv));
      }

      if (isCurrent) {
        setMessages((prev) =>
          prev.some((existing) => existing.id === message.id) ? prev : [...prev, message]
        );
        if (user && message.senderId !== user.id) {
          socketRef.current?.emit('messages:markRead', {
            conversationId: message.conversationId,
          });
        }
      }
    },
    onMessagesRead: ({ conversationId, readerId }) => {
      if (conversationId !== activeConversationIdRef.current || !readerId) return;
      setMessages((prev) =>
        prev.map((msg) =>
          msg.readBy?.includes(readerId)
            ? msg
            : { ...msg, readBy: [...(msg.readBy || []), readerId] }
        )
      );
    },
    onTypingStart: ({ conversationId }) => {
      if (!conversationId) return;
      setTypingByConv((prev) => ({ ...prev, [conversationId]: true }));
    },
    onTypingStop: ({ conversationId }) => {
      if (!conversationId) return;
      setTypingByConv((prev) => ({ ...prev, [conversationId]: false }));
    },
  });

  useEffect(() => {
    if (!user || !token) {
      setConversations([]);
      setActiveConversationId('');
      setMessages([]);
      setTypingByConv({});
      return;
    }

    let cancelled = false;
    apiRequest('/chat/conversations', { token })
      .then((data) => {
        if (!cancelled) {
          setConversations(data.conversations || []);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setConversations([]);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [user, token]);

  useEffect(() => {
    if (!activeConversationId || !token) {
      setMessages([]);
      return;
    }

    let cancelled = false;
    setLoadingMessages(true);

    apiRequest(`/chat/conversations/${activeConversationId}/messages`, { token })
      .then((data) => {
        if (cancelled) return;
        setMessages(data.messages || []);
        setConversations((prev) =>
          prev.map((conv) =>
            conv.id === activeConversationId ? { ...conv, unreadCount: 0 } : conv
          )
        );
      })
      .finally(() => {
        if (!cancelled) setLoadingMessages(false);
      });

    return () => {
      cancelled = true;
    };
  }, [activeConversationId, token]);

  const handleConnectByUniqueId = useCallback(
    async (uniqueId) => {
      const data = await apiRequest('/chat/connect', {
        method: 'POST',
        token,
        body: { uniqueId },
      });

      const conversation = data.conversation;
      setConversations((prev) => upsertConversation(prev, conversation));
      setActiveConversationId(conversation.id);
    },
    [token]
  );

  const handleSendMessage = useCallback(
    async (conversationId, text) => {
      const socket = socketRef.current;

      if (socket?.connected) {
        const result = await new Promise((resolve, reject) => {
          socket.emit('message:send', { conversationId, text }, (ack) => {
            if (ack?.ok) {
              resolve(ack.message);
            } else {
              reject(new Error(ack?.error || 'Failed to send message'));
            }
          });
        });

        setMessages((prev) =>
          prev.some((existing) => existing.id === result.id) ? prev : [...prev, result]
        );
        return result;
      }

      const data = await apiRequest(`/chat/conversations/${conversationId}/messages`, {
        method: 'POST',
        token,
        body: { text },
      });
      setMessages((prev) =>
        prev.some((existing) => existing.id === data.message.id) ? prev : [...prev, data.message]
      );
      return data.message;
    },
    [socketRef, token]
  );

  const handleTypingChange = useCallback(
    (conversationId, isTyping) => {
      const socket = socketRef.current;
      if (!socket?.connected || !conversationId) return;
      socket.emit(isTyping ? 'typing:start' : 'typing:stop', { conversationId });
    },
    [socketRef]
  );

  if (initializing) {
    return (
      <div className="splash-loader">
        <div className="spinner" />
        <p>Restoring your CipherID session...</p>
      </div>
    );
  }

  if (!user) {
    return <AuthScreen />;
  }

  const activeConversation =
    conversations.find((conv) => conv.id === activeConversationId) || null;
  const activePeerId = activeConversation?.peer?.id;

  return (
    <div className="workspace-shell">
      <div className="workspace-frame">
        <Sidebar
          user={user}
          conversations={conversations}
          activeConversationId={activeConversationId}
          onlineUserIds={onlineUserIds}
          typingByConv={typingByConv}
          socketConnected={connected}
          onSelectConversation={setActiveConversationId}
          onOpenConnect={() => setConnectOpen(true)}
          onLogout={logout}
          hiddenOnMobile={Boolean(activeConversationId)}
        />

        <ChatWindow
          user={user}
          conversation={activeConversation}
          messages={messages}
          loadingMessages={loadingMessages}
          isPeerOnline={Boolean(activePeerId && onlineUserIds.has(activePeerId))}
          isPeerTyping={Boolean(activeConversationId && typingByConv[activeConversationId])}
          onBack={() => setActiveConversationId('')}
          onOpenConnect={() => setConnectOpen(true)}
          onSendMessage={handleSendMessage}
          onTypingChange={handleTypingChange}
          hiddenOnMobile={!activeConversationId}
        />
      </div>

      <ConnectModal
        isOpen={connectOpen}
        myUniqueId={user.uniqueId}
        onClose={() => setConnectOpen(false)}
        onConnect={handleConnectByUniqueId}
      />
    </div>
  );
}
