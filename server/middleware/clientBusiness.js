import { ClientProfile } from '../models/index.js';
import { ApiError } from '../utils/ApiError.js';

// Use after requireRole('client'). Finds the business of the logged-in client.
// All client queries use this id, so an id in a request can never select
// another business.
export async function requireClientBusiness(req, res, next) {
  const profile = await ClientProfile.findOne({ where: { userId: req.user.id } });
  if (!profile) throw new ApiError(404, 'PROFILE_NOT_FOUND', 'No business is linked');
  req.user.businessId = profile.businessId;
  next();
}
