import mongoose from 'mongoose';
import { Conversation } from '../models/Conversation.js';
import { Message } from '../models/Message.js';
import { User } from '../models/User.js';
import { toConversationDto, toMessageDto } from '../utils/serialize.js';

function createHttpError(statusCode, message) {
  const err = new Error(message);
  err.statusCode = statusCode;
  return err;
}

/**
 * Load a conversation and verify the acting user is one of its participants.
 */
export async function getAuthorizedConversation(conversationId, userId) {
  if (!mongoose.Types.ObjectId.isValid(conversationId)) {
    throw createHttpError(400, 'Invalid conversation ID');
  }

  const conversation = await Conversation.findById(conversationId).populate(
    'participants',
    'name uniqueId'
  );

  if (!conversation) {
    throw createHttpError(404, 'Conversation not found');
  }

  const isMember = conversation.participants.some(
    (participant) => String(participant._id) === String(userId)
  );

  if (!isMember) {
    throw createHttpError(403, 'You do not have access to this conversation');
  }

  return conversation;
}

/**
 * Connect the current user to another user using their 5-digit Unique ID.
 * Returns an existing 1-on-1 conversation if already connected.
 */
export async function connectUsersByUniqueId({ currentUser, targetUniqueId, io }) {
  const cleanId = String(targetUniqueId || '').trim();
  if (!/^\d{5}$/.test(cleanId)) {
    throw createHttpError(400, 'Please enter a valid 5-digit Unique ID');
  }

  if (cleanId === currentUser.uniqueId) {
    throw createHttpError(400, 'You cannot connect with your own Unique ID');
  }

  const targetUser = await User.findOne({ uniqueId: cleanId });
  if (!targetUser) {
    throw createHttpError(404, `No user found with Unique ID ${cleanId}`);
  }

  const pairKey = [String(currentUser._id), String(targetUser._id)].sort().join(':');
  let conversation = await Conversation.findOne({ pairKey }).populate(
    'participants',
    'name uniqueId'
  );
  let isNew = false;

  if (!conversation) {
    try {
      const created = await Conversation.create({
        participants: [currentUser._id, targetUser._id],
        pairKey,
        lastMessageAt: new Date(),
      });
      conversation = await Conversation.findById(created._id).populate(
        'participants',
        'name uniqueId'
      );
      isNew = true;
    } catch (err) {
      // Handle rare concurrent connect race condition gracefully.
      if (err?.code === 11000) {
        conversation = await Conversation.findOne({ pairKey }).populate(
          'participants',
          'name uniqueId'
        );
      } else {
        throw err;
      }
    }
  }

  if (isNew && io) {
    for (const participant of conversation.participants) {
      io.to(`user:${participant._id}`).emit('conversation:new', {
        conversation: toConversationDto(conversation, participant._id, 0),
      });
    }
  }

  const unreadCount = isNew
    ? 0
    : await Message.countDocuments({
        conversationId: conversation._id,
        senderId: { $ne: currentUser._id },
        readBy: { $ne: currentUser._id },
      });

  return {
    conversation: toConversationDto(conversation, currentUser._id, unreadCount),
    isNew,
  };
}

/**
 * List all conversations for a user along with accurate unread message counts.
 */
export async function listUserConversations(userId) {
  const userObjectId = new mongoose.Types.ObjectId(String(userId));
  const conversations = await Conversation.find({ participants: userObjectId })
    .sort({ lastMessageAt: -1 })
    .populate('participants', 'name uniqueId');

  if (conversations.length === 0) {
    return [];
  }

  const conversationIds = conversations.map((conv) => conv._id);
  const unreadAgg = await Message.aggregate([
    {
      $match: {
        conversationId: { $in: conversationIds },
        senderId: { $ne: userObjectId },
        readBy: { $ne: userObjectId },
      },
    },
    {
      $group: {
        _id: '$conversationId',
        count: { $sum: 1 },
      },
    },
  ]);

  const unreadMap = new Map(unreadAgg.map((row) => [String(row._id), row.count]));

  return conversations.map((conv) =>
    toConversationDto(conv, userId, unreadMap.get(String(conv._id)) || 0)
  );
}

/**
 * Fetch chronological messages for an authorized conversation and mark incoming messages read.
 */
export async function getConversationMessages({ conversationId, userId, io }) {
  const conversation = await getAuthorizedConversation(conversationId, userId);

  const messages = await Message.find({ conversationId: conversation._id }).sort({
    createdAt: 1,
  });

  await markConversationRead({ conversation, userId, io });

  return messages.map(toMessageDto);
}

/**
 * Persist a new message and broadcast it in real-time to all participants.
 */
export async function createAndBroadcastMessage({ conversationId, senderId, text, io }) {
  const trimmed = String(text || '').trim();
  if (!trimmed) {
    throw createHttpError(400, 'Message cannot be empty');
  }
  if (trimmed.length > 2000) {
    throw createHttpError(400, 'Message cannot exceed 2000 characters');
  }

  const conversation = await getAuthorizedConversation(conversationId, senderId);
  const message = await Message.create({
    conversationId: conversation._id,
    senderId,
    text: trimmed,
    readBy: [senderId],
  });

  conversation.lastMessageText = trimmed;
  conversation.lastMessageSender = senderId;
  conversation.lastMessageAt = message.createdAt;
  await conversation.save();

  const messageDto = toMessageDto(message);

  if (io) {
    for (const participant of conversation.participants) {
      const participantId = String(participant._id);
      const unreadCount =
        participantId === String(senderId)
          ? 0
          : await Message.countDocuments({
              conversationId: conversation._id,
              senderId: { $ne: participant._id },
              readBy: { $ne: participant._id },
            });

      io.to(`user:${participantId}`).emit('message:new', {
        message: messageDto,
        conversation: toConversationDto(conversation, participantId, unreadCount),
      });
    }
  }

  return messageDto;
}

/**
 * Mark all incoming messages in a conversation as read by the specified user.
 */
export async function markConversationRead({ conversation, conversationId, userId, io }) {
  const activeConversation =
    conversation || (await getAuthorizedConversation(conversationId, userId));

  const result = await Message.updateMany(
    {
      conversationId: activeConversation._id,
      senderId: { $ne: userId },
      readBy: { $ne: userId },
    },
    {
      $addToSet: { readBy: userId },
    }
  );

  if (result.modifiedCount > 0 && io) {
    for (const participant of activeConversation.participants) {
      io.to(`user:${participant._id}`).emit('messages:read', {
        conversationId: String(activeConversation._id),
        readerId: String(userId),
      });
    }
  }
}
