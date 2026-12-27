import { Router } from 'express';
import { changePassword } from '../controllers/authController.js';
import * as controller from '../controllers/clientController.js';
import { download, upload } from '../controllers/documentController.js';
import {
  changeWith,
  createWith,
  getWith,
  listWith,
  optionsWith,
} from '../controllers/recordController.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { requireClientBusiness } from '../middleware/clientBusiness.js';
import { numericParam } from '../middleware/numericParam.js';
import { passwordLimiter } from '../middleware/passwordLimiter.js';
import { receiveFile } from '../middleware/receiveFile.js';
import { validate, validateQuery } from '../middleware/validate.js';
import * as applications from '../services/applicationService.js';
import * as client from '../services/clientService.js';
import * as documents from '../services/documentService.js';
import * as notifications from '../services/notificationService.js';
import * as requests from '../services/serviceRequestService.js';
import * as schemas from '../utils/schemas.js';

const router = Router();
router.param('id', numericParam);

router.use(requireAuth, requireRole('client'), requireClientBusiness);

router.get('/dashboard', optionsWith(client.getDashboard));
router.get('/business', controller.getBusiness);
router.put('/business', validate(schemas.clientBusinessSchema), controller.updateBusiness);

router.get(
  '/projects',
  validateQuery(schemas.clientProjectFilterSchema),
  listWith(client.listProjects)
);
router.get('/projects/:id', getWith(client.getProject));
router.get(
  '/applications',
  validateQuery(schemas.clientApplicationFilterSchema),
  listWith(client.listApplications)
);
router.post(
  '/applications',
  validate(schemas.clientApplicationSchema),
  createWith(applications.submitApplication)
);
router.get('/applications/:id', getWith(client.getApplication));

router.get(
  '/grants',
  validateQuery(schemas.clientGrantFilterSchema),
  listWith(client.listAvailableGrants)
);
router.get('/grants/:id', getWith(client.getAvailableGrant));

router.get(
  '/documents',
  validateQuery(schemas.clientDocumentFilterSchema),
  listWith(documents.listDocuments)
);
router.get('/documents/options', optionsWith(documents.getDocumentOptions));
router.post('/documents', validateQuery(schemas.documentUploadSchema), receiveFile, upload);
router.get('/documents/:id/file', download);

router.get(
  '/service-requests',
  validateQuery(schemas.clientRequestFilterSchema),
  listWith(requests.listRequests)
);
router.post(
  '/service-requests',
  validate(schemas.serviceRequestSchema),
  createWith(requests.createRequest)
);
router.get('/service-requests/:id', getWith(requests.getRequest));

router.get(
  '/notifications',
  validateQuery(schemas.notificationFilterSchema),
  listWith(notifications.listNotifications)
);
router.get('/notifications/unread', controller.getUnreadCount);
router.post('/notifications/read', controller.markAllRead);
router.patch('/notifications/:id/read', changeWith(notifications.markRead));

router.get('/profile', controller.getProfile);
router.put('/profile', validate(schemas.ownProfileSchema), controller.updateProfile);
router.put('/password', passwordLimiter, validate(schemas.ownPasswordSchema), changePassword);

export default router;
