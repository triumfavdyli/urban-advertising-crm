import { Router } from 'express';
import {
  changeWith,
  createWith,
  getWith,
  listWith,
  optionsWith,
  removeWith,
} from '../controllers/recordController.js';
import { requireRole } from '../middleware/auth.js';
import { numericParam } from '../middleware/numericParam.js';
import { validate, validateQuery } from '../middleware/validate.js';
import * as commissions from '../services/commissionService.js';
import * as partners from '../services/partnerService.js';
import * as referrals from '../services/referralService.js';
import * as schemas from '../utils/schemas.js';

const router = Router();
router.param('id', numericParam);

router.get(
  '/referrals',
  validateQuery(schemas.referralFilterSchema),
  listWith(referrals.listReferrals)
);
router.post('/referrals', validate(schemas.referralSchema), createWith(referrals.createReferral));
router.get('/referrals/:id', getWith(referrals.getReferral));
router.put(
  '/referrals/:id',
  validate(schemas.referralUpdateSchema),
  changeWith(referrals.updateReferral)
);
router.patch(
  '/referrals/:id/status',
  validate(schemas.referralStatusSchema),
  changeWith(referrals.updateReferral)
);
router.delete('/referrals/:id', removeWith(referrals.deleteReferral));

router.use(['/partners', '/commissions'], requireRole('admin'));

router.get('/partners', validateQuery(schemas.partnerFilterSchema), listWith(partners.listPartners));
router.get('/partners/:id', getWith(partners.getPartner));

router.get(
  '/commissions',
  validateQuery(schemas.commissionFilterSchema),
  listWith(commissions.listCommissions)
);
router.post(
  '/commissions',
  validate(schemas.commissionSchema),
  createWith(commissions.createCommission)
);
router.get('/commissions/options', optionsWith(commissions.getCommissionOptions));
router.put(
  '/commissions/:id',
  validate(schemas.commissionSchema),
  changeWith(commissions.updateCommission)
);
router.delete('/commissions/:id', removeWith(commissions.deleteCommission));

export default router;
