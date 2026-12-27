import { Router } from 'express';
import { getUnreadCount, markAllRead } from '../controllers/clientController.js';
import { changeWith, listWith } from '../controllers/recordController.js';
import { numericParam } from '../middleware/numericParam.js';
import { validateQuery } from '../middleware/validate.js';
import * as notifications from '../services/notificationService.js';
import { notificationFilterSchema } from '../utils/schemas.js';

const router = Router();
router.param('id', numericParam);

router.get(
  '/notifications',
  validateQuery(notificationFilterSchema),
  listWith(notifications.listNotifications)
);
router.get('/notifications/unread', getUnreadCount);
router.post('/notifications/read', markAllRead);
router.patch('/notifications/:id/read', changeWith(notifications.markRead));

export default router;
