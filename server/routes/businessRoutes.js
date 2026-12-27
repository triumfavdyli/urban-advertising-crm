import express, { Router } from 'express';
import * as controller from '../controllers/businessController.js';
import { numericParam } from '../middleware/numericParam.js';
import { validate, validateQuery } from '../middleware/validate.js';
import { importBusinesses, previewImport } from '../services/businessImportService.js';
import {
  businessFilterSchema,
  businessImportSchema,
  businessSchema,
  contactSchema,
} from '../utils/schemas.js';

const router = Router();

router.param('id', numericParam);
router.param('contactId', numericParam);

router.get('/', validateQuery(businessFilterSchema), controller.list);
router.post('/', validate(businessSchema), controller.create);
router.get('/options', controller.options);

const importBody = [express.json({ limit: '5mb' }), validate(businessImportSchema)];
router.post('/import/preview', importBody, async (req, res) => {
  res.json(await previewImport(req.body, req.user));
});
router.post('/import', importBody, async (req, res) => {
  res.json(await importBusinesses(req.body, req.user));
});

router.get('/:id', controller.get);
router.put('/:id', validate(businessSchema), controller.update);
router.delete('/:id', controller.remove);

router.post('/:id/contacts', validate(contactSchema), controller.createContact);
router.put('/:id/contacts/:contactId', validate(contactSchema), controller.updateContact);
router.delete('/:id/contacts/:contactId', controller.removeContact);

export default router;
