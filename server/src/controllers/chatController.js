import {
  connectUsersByUniqueId,
  createAndBroadcastMessage,
  getConversationMessages,
  listUserConversations,
  markConversationRead,
} from '../services/chatService.js';

export async function connect(req, res, next) {
  try {
    const result = await connectUsersByUniqueId({
      currentUser: req.user,
      targetUniqueId: req.body.uniqueId,
      io: req.app.get('io'),
    });
    return res.status(result.isNew ? 201 : 200).json(result);
  } catch (err) {
    return next(err);
  }
}

export async function getConversations(req, res, next) {
  try {
    const conversations = await listUserConversations(req.user._id);
    return res.status(200).json({ conversations });
  } catch (err) {
    return next(err);
  }
}

export async function getMessages(req, res, next) {
  try {
    const messages = await getConversationMessages({
      conversationId: req.params.id,
      userId: req.user._id,
      io: req.app.get('io'),
    });
    return res.status(200).json({ messages });
  } catch (err) {
    return next(err);
  }
}

export async function sendMessage(req, res, next) {
  try {
    const message = await createAndBroadcastMessage({
      conversationId: req.params.id,
      senderId: req.user._id,
      text: req.body.text,
      io: req.app.get('io'),
    });
    return res.status(201).json({ message });
  } catch (err) {
    return next(err);
  }
}

export async function markRead(req, res, next) {
  try {
    await markConversationRead({
      conversationId: req.params.id,
      userId: req.user._id,
      io: req.app.get('io'),
    });
    return res.status(200).json({ ok: true });
  } catch (err) {
    return next(err);
  }
}
