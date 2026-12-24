import { Router } from 'express';
import {
  connect,
  getConversations,
  getMessages,
  markRead,
  sendMessage,
} from '../controllers/chatController.js';
import { requireAuth } from '../middleware/auth.js';

const router = Router();

router.use(requireAuth);

router.post('/connect', connect);
router.get('/conversations', getConversations);
router.get('/conversations/:id/messages', getMessages);
router.post('/conversations/:id/messages', sendMessage);
router.patch('/conversations/:id/read', markRead);

export default router;
