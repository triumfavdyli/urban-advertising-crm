import { Router } from 'express';
import {
  createClient,
  createEmployee,
  createPartner,
  deleteAccount,
  listAccounts,
  setAccountActive,
  updateAccount,
} from '../controllers/accountController.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { numericParam } from '../middleware/numericParam.js';
import { validate, validateQuery } from '../middleware/validate.js';
import {
  accountFilterSchema,
  accountStatusSchema,
  accountUpdateSchema,
  clientSchema,
  employeeSchema,
  partnerSchema,
} from '../utils/schemas.js';

const router = Router();

router.param('id', numericParam);
router.use(requireAuth);
router.post('/employees', requireRole('admin'), validate(employeeSchema), createEmployee);
router.post('/partners', requireRole('admin'), validate(partnerSchema), createPartner);
router.post('/clients', requireRole('admin', 'employee'), validate(clientSchema), createClient);

router.get('/', requireRole('admin'), validateQuery(accountFilterSchema), listAccounts);
router.put('/:id', requireRole('admin'), validate(accountUpdateSchema), updateAccount);
router.patch('/:id/status', requireRole('admin'), validate(accountStatusSchema), setAccountActive);
router.delete('/:id', requireRole('admin'), deleteAccount);

export default router;
