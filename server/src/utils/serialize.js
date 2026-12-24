/**
 * Serialize a User document for public sharing across chats.
 * Intentionally omits email and any private credentials so users never expose contact info.
 */
export function toPublicUser(user) {
  if (!user) return null;
  return {
    id: String(user._id),
    name: user.name,
    uniqueId: user.uniqueId,
  };
}

/**
 * Serialize a Conversation document tailored to the viewing user.
 */
export function toConversationDto(conversation, currentUserId, unreadCount = 0) {
  const viewerId = String(currentUserId);
  const serializedParticipants = (conversation.participants || []).map(toPublicUser);
  const peer =
    serializedParticipants.find((participant) => participant.id !== viewerId) ||
    serializedParticipants[0] ||
    null;

  return {
    id: String(conversation._id),
    peer,
    participants: serializedParticipants,
    lastMessageText: conversation.lastMessageText || '',
    lastMessageSender: conversation.lastMessageSender
      ? String(conversation.lastMessageSender)
      : null,
    lastMessageAt: conversation.lastMessageAt || conversation.updatedAt,
    unreadCount,
    updatedAt: conversation.updatedAt,
  };
}

/**
 * Serialize a Message document into a plain JSON object.
 */
export function toMessageDto(message) {
  return {
    id: String(message._id),
    conversationId: String(message.conversationId),
    senderId: String(message.senderId),
    text: message.text,
    readBy: (message.readBy || []).map(String),
    createdAt: message.createdAt,
  };
}
