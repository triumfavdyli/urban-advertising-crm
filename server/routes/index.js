import { Router } from 'express';
import { getHealth } from '../controllers/healthController.js';
import accountRoutes from './accountRoutes.js';
import authRoutes from './authRoutes.js';
import clientRoutes from './clientRoutes.js';
import crmRoutes from './crmRoutes.js';
import partnerRoutes from './partnerRoutes.js';

const router = Router();

router.get('/health', getHealth);
router.use('/auth', authRoutes);
router.use('/accounts', accountRoutes);
router.use('/crm', crmRoutes);
router.use('/client', clientRoutes);
router.use('/partner', partnerRoutes);

export default router;
