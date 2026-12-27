import { Router } from 'express';
import { changePassword } from '../controllers/authController.js';
import { getWith, listWith, optionsWith } from '../controllers/recordController.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { numericParam } from '../middleware/numericParam.js';
import { requirePartner } from '../middleware/partnerProfile.js';
import { passwordLimiter } from '../middleware/passwordLimiter.js';
import { validate, validateQuery } from '../middleware/validate.js';
import * as partners from '../services/partnerService.js';
import * as schemas from '../utils/schemas.js';

const router = Router();
router.param('id', numericParam);

router.use(requireAuth, requireRole('partner'), requirePartner);

router.get('/dashboard', optionsWith(partners.getDashboard));
router.get(
  '/referrals',
  validateQuery(schemas.referralFilterSchema),
  listWith(partners.listOwnReferrals)
);
router.get('/referrals/:id', getWith(partners.getOwnReferral));
router.get(
  '/commissions',
  validateQuery(schemas.ownCommissionFilterSchema),
  listWith(partners.listOwnCommissions)
);

router.get('/profile', optionsWith(partners.getOwnProfile));
router.put('/profile', validate(schemas.partnerProfileSchema), async (req, res) => {
  res.json(await partners.updateOwnProfile(req.body, req.user));
});
router.put('/password', passwordLimiter, validate(schemas.ownPasswordSchema), changePassword);

export default router;
