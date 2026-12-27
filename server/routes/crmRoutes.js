import { Router } from 'express';
import { getDashboard } from '../controllers/dashboardController.js';
import { listWith } from '../controllers/recordController.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { validateQuery } from '../middleware/validate.js';
import { getReports } from '../services/reportService.js';
import { reportFilterSchema } from '../utils/schemas.js';
import assistantRoutes from './assistantRoutes.js';
import businessRoutes from './businessRoutes.js';
import documentRoutes from './documentRoutes.js';
import grantRoutes from './grantRoutes.js';
import notificationRoutes from './notificationRoutes.js';
import recordRoutes from './recordRoutes.js';
import referralRoutes from './referralRoutes.js';

const router = Router();

router.use(requireAuth, requireRole('admin', 'employee'));
router.get('/dashboard', getDashboard);
router.get('/reports', validateQuery(reportFilterSchema), listWith(getReports));
router.use('/businesses', businessRoutes);
router.use(recordRoutes);
router.use(grantRoutes);
router.use(documentRoutes);
router.use(referralRoutes);
router.use(assistantRoutes);
router.use(notificationRoutes);

export default router;
