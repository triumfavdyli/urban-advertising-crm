import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import { optionsWith } from '../controllers/recordController.js';
import { numericParam } from '../middleware/numericParam.js';
import { validate } from '../middleware/validate.js';
import * as assistant from '../services/grantAssistantService.js';
import { grantMatchSchema } from '../utils/schemas.js';

const router = Router();
router.param('id', numericParam);

const aiLimiter = rateLimit({
  windowMs: 10 * 60 * 1000,
  limit: 20,
  keyGenerator: (req) => String(req.user.id),
  standardHeaders: true,
  legacyHeaders: false,
  message: { code: 'AI_LIMIT', message: 'Too many AI requests. Try again later.' },
});

router.get('/ai/status', optionsWith(assistant.getStatus));
router.post('/grants/:id/ai-summary', aiLimiter, async (req, res) => {
  res.json(await assistant.summarizeGrant(req.params.id));
});
router.post('/grants/:id/ai-match', aiLimiter, validate(grantMatchSchema), async (req, res) => {
  res.json(await assistant.matchBusiness(req.params.id, req.body, req.user));
});

export default router;
