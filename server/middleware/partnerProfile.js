import { Partner } from '../models/index.js';
import { ApiError } from '../utils/ApiError.js';

// Use after requireRole('partner'). All partner queries use the id found here, so
// an id in a request can never select the data of another partner.
export async function requirePartner(req, res, next) {
  const partner = await Partner.findOne({ attributes: ['id'], where: { userId: req.user.id } });
  if (!partner) throw new ApiError(404, 'PROFILE_NOT_FOUND', 'No partner profile is linked');
  req.user.partnerId = partner.id;
  next();
}
