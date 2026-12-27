import { Router } from 'express';
import { download, upload } from '../controllers/documentController.js';
import {
  changeWith,
  getWith,
  listWith,
  optionsWith,
  removeWith,
} from '../controllers/recordController.js';
import { numericParam } from '../middleware/numericParam.js';
import { receiveFile } from '../middleware/receiveFile.js';
import { validate, validateQuery } from '../middleware/validate.js';
import * as documents from '../services/documentService.js';
import * as requests from '../services/serviceRequestService.js';
import * as schemas from '../utils/schemas.js';

const router = Router();
router.param('id', numericParam);

router.get(
  '/documents',
  validateQuery(schemas.documentFilterSchema),
  listWith(documents.listDocuments)
);
router.get('/documents/options', optionsWith(documents.getDocumentOptions));
router.post('/documents', validateQuery(schemas.documentUploadSchema), receiveFile, upload);
router.get('/documents/:id/file', download);
router.patch(
  '/documents/:id',
  validate(schemas.documentVisibilitySchema),
  changeWith(documents.setVisibility)
);
router.delete('/documents/:id', removeWith(documents.deleteDocument));

router.get(
  '/service-requests',
  validateQuery(schemas.requestFilterSchema),
  listWith(requests.listRequests)
);
router.get('/service-requests/:id', getWith(requests.getRequest));
router.patch(
  '/service-requests/:id/status',
  validate(schemas.requestStatusSchema),
  changeWith(requests.setRequestStatus)
);

export default router;
