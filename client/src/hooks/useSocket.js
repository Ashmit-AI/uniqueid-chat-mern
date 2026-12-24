import { useEffect, useRef, useState } from 'react';
import { io } from 'socket.io-client';

const SOCKET_ORIGIN =
  (import.meta.env.VITE_SOCKET_URL || import.meta.env.VITE_API_URL || '').replace(/\/+$/, '') ||
  '/';

/**
 * Maintain an authenticated Socket.IO connection and track live peer presence.
 */
export function useSocket(token, handlers) {
  const [connected, setConnected] = useState(false);
  const [onlineUserIds, setOnlineUserIds] = useState(() => new Set());
  const socketRef = useRef(null);
  const handlersRef = useRef(handlers);

  handlersRef.current = handlers;

  useEffect(() => {
    if (!token) {
      setConnected(false);
      setOnlineUserIds(new Set());
      return;
    }

    const socket = io(SOCKET_ORIGIN, {
      auth: { token },
      transports: ['websocket', 'polling'],
    });
    socketRef.current = socket;

    socket.on('connect', () => setConnected(true));
    socket.on('disconnect', () => setConnected(false));

    socket.on('presence:list', ({ onlineUserIds: ids = [] }) => {
      setOnlineUserIds(new Set(ids));
    });

    socket.on('presence:update', ({ userId, isOnline }) => {
      setOnlineUserIds((prev) => {
        const next = new Set(prev);
        if (isOnline) {
          next.add(userId);
        } else {
          next.delete(userId);
        }
        return next;
      });
    });

    socket.on('conversation:new', (payload) => {
      handlersRef.current?.onConversationNew?.(payload);
    });

    socket.on('message:new', (payload) => {
      handlersRef.current?.onMessageNew?.(payload);
    });

    socket.on('messages:read', (payload) => {
      handlersRef.current?.onMessagesRead?.(payload);
    });

    socket.on('typing:start', (payload) => {
      handlersRef.current?.onTypingStart?.(payload);
    });

    socket.on('typing:stop', (payload) => {
      handlersRef.current?.onTypingStop?.(payload);
    });

    return () => {
      socket.disconnect();
      socketRef.current = null;
      setConnected(false);
    };
  }, [token]);

  return {
    socketRef,
    connected,
    onlineUserIds,
  };
}
