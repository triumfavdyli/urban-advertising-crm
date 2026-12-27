import { Router } from 'express';
import {
  changeWith,
  createWith,
  listWith,
  removeWith,
} from '../controllers/recordController.js';
import { numericParam } from '../middleware/numericParam.js';
import { validate, validateQuery } from '../middleware/validate.js';
import * as activities from '../services/activityService.js';
import * as leads from '../services/leadService.js';
import * as access from '../services/recordAccess.js';
import * as tasks from '../services/taskService.js';
import * as schemas from '../utils/schemas.js';

const router = Router();
router.param('id', numericParam);

router.get('/form-options', async (req, res) => {
  res.json(await access.getFormOptions(req.user));
});

router.get('/leads', validateQuery(schemas.leadFilterSchema), listWith(leads.listLeads));
router.post('/leads', validate(schemas.leadSchema), createWith(leads.createLead));
router.put('/leads/:id', validate(schemas.leadSchema), changeWith(leads.updateLead));
router.patch(
  '/leads/:id/status',
  validate(schemas.leadStatusSchema),
  changeWith(leads.setLeadStatus)
);
router.delete('/leads/:id', removeWith(leads.deleteLead));

router.get(
  '/activities',
  validateQuery(schemas.activityFilterSchema),
  listWith(activities.listActivities)
);
router.post('/activities', validate(schemas.activitySchema), createWith(activities.createActivity));
router.put(
  '/activities/:id',
  validate(schemas.activitySchema),
  changeWith(activities.updateActivity)
);
router.delete('/activities/:id', removeWith(activities.deleteActivity));

router.get('/tasks', validateQuery(schemas.taskFilterSchema), listWith(tasks.listTasks));
router.post('/tasks', validate(schemas.taskSchema), createWith(tasks.createTask));
router.put('/tasks/:id', validate(schemas.taskSchema), changeWith(tasks.updateTask));
router.patch(
  '/tasks/:id/status',
  validate(schemas.taskStatusSchema),
  changeWith(tasks.setTaskStatus)
);
router.delete('/tasks/:id', removeWith(tasks.deleteTask));

export default router;
