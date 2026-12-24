import { verifyTokenAndLoadUser } from '../middleware/auth.js';
import {
  createAndBroadcastMessage,
  getAuthorizedConversation,
  markConversationRead,
} from '../services/chatService.js';

/**
 * Configure Socket.IO authentication, online presence, typing indicators, and real-time messaging.
 */
export function registerSocketHandlers(io) {
  const onlineSocketsByUser = new Map();

  io.use(async (socket, next) => {
    try {
      const token = socket.handshake.auth?.token;
      const user = await verifyTokenAndLoadUser(token);
      socket.data.user = user;
      next();
    } catch (err) {
      next(new Error(err.message || 'Unauthorized socket connection'));
    }
  });

  io.on('connection', (socket) => {
    const userId = String(socket.data.user._id);
    socket.join(`user:${userId}`);

    let userSockets = onlineSocketsByUser.get(userId);
    const wasOffline = !userSockets || userSockets.size === 0;
    if (!userSockets) {
      userSockets = new Set();
      onlineSocketsByUser.set(userId, userSockets);
    }
    userSockets.add(socket.id);

    socket.emit('presence:list', {
      onlineUserIds: Array.from(onlineSocketsByUser.keys()),
    });

    if (wasOffline) {
      socket.broadcast.emit('presence:update', { userId, isOnline: true });
    }

    socket.on('message:send', async ({ conversationId, text } = {}, ack) => {
      try {
        const message = await createAndBroadcastMessage({
          conversationId,
          senderId: userId,
          text,
          io,
        });
        if (typeof ack === 'function') {
          ack({ ok: true, message });
        }
      } catch (err) {
        if (typeof ack === 'function') {
          ack({ ok: false, error: err.message || 'Failed to send message' });
        }
      }
    });

    socket.on('messages:markRead', async ({ conversationId } = {}) => {
      try {
        if (!conversationId) return;
        await markConversationRead({ conversationId, userId, io });
      } catch {
        // Ignore read receipts for inaccessible conversations.
      }
    });

    const handleTypingEvent = (eventName) => async ({ conversationId } = {}) => {
      try {
        if (!conversationId) return;
        const conversation = await getAuthorizedConversation(conversationId, userId);
        for (const participant of conversation.participants) {
          const participantId = String(participant._id);
          if (participantId !== userId) {
            io.to(`user:${participantId}`).emit(eventName, {
              conversationId: String(conversation._id),
              userId,
            });
          }
        }
      } catch {
        // Ignore typing events for invalid or unauthorized conversations.
      }
    };

    socket.on('typing:start', handleTypingEvent('typing:start'));
    socket.on('typing:stop', handleTypingEvent('typing:stop'));

    socket.on('disconnect', () => {
      const sockets = onlineSocketsByUser.get(userId);
      if (!sockets) return;

      sockets.delete(socket.id);
      if (sockets.size === 0) {
        onlineSocketsByUser.delete(userId);
        socket.broadcast.emit('presence:update', { userId, isOnline: false });
      }
    });
  });
}
