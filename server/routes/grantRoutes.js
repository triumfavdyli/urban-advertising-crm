import { Router } from 'express';
import {
  changeWith,
  createWith,
  getWith,
  listWith,
  optionsWith,
  removeWith,
} from '../controllers/recordController.js';
import { numericParam } from '../middleware/numericParam.js';
import { validate, validateQuery } from '../middleware/validate.js';
import * as applications from '../services/applicationService.js';
import * as grants from '../services/grantService.js';
import * as projects from '../services/projectService.js';
import * as schemas from '../utils/schemas.js';

const router = Router();
router.param('id', numericParam);

router.get('/grants', validateQuery(schemas.grantFilterSchema), listWith(grants.listGrants));
router.post('/grants', validate(schemas.grantSchema), createWith(grants.createGrant));
router.get('/grants/options', optionsWith(grants.getGrantOptions));
router.get('/grants/:id', getWith(grants.getGrant));
router.put('/grants/:id', validate(schemas.grantSchema), changeWith(grants.updateGrant));
router.delete('/grants/:id', removeWith(grants.deleteGrant));

router.get(
  '/applications',
  validateQuery(schemas.applicationFilterSchema),
  listWith(applications.listApplications)
);
router.post(
  '/applications',
  validate(schemas.applicationSchema),
  createWith(applications.createApplication)
);
router.get('/applications/options', optionsWith(applications.getApplicationOptions));
router.get('/applications/:id', getWith(applications.getApplication));
router.put(
  '/applications/:id',
  validate(schemas.applicationSchema),
  changeWith(applications.updateApplication)
);
router.patch(
  '/applications/:id/status',
  validate(schemas.applicationStatusSchema),
  changeWith(applications.updateApplication)
);
router.delete('/applications/:id', removeWith(applications.deleteApplication));

router.get('/projects', validateQuery(schemas.projectFilterSchema), listWith(projects.listProjects));
router.post('/projects', validate(schemas.projectSchema), createWith(projects.createProject));
router.get('/projects/:id', getWith(projects.getProject));
router.put('/projects/:id', validate(schemas.projectSchema), changeWith(projects.updateProject));
router.patch(
  '/projects/:id/status',
  validate(schemas.projectStatusSchema),
  changeWith(projects.updateProject)
);
router.delete('/projects/:id', removeWith(projects.deleteProject));

export default router;
