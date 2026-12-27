import * as businesses from '../services/businessService.js';

export async function list(req, res) {
  res.json(await businesses.listBusinesses(req.filters, req.user));
}

export async function options(req, res) {
  res.json(await businesses.getOptions(req.user));
}

export async function get(req, res) {
  res.json({ business: await businesses.getBusiness(req.params.id, req.user) });
}

export async function create(req, res) {
  res.status(201).json({ business: await businesses.createBusiness(req.body, req.user) });
}

export async function update(req, res) {
  res.json({ business: await businesses.updateBusiness(req.params.id, req.body, req.user) });
}

export async function remove(req, res) {
  await businesses.deleteBusiness(req.params.id, req.user);
  res.status(204).end();
}

export async function createContact(req, res) {
  const contact = await businesses.createContact(req.params.id, req.body, req.user);
  res.status(201).json({ contact });
}

export async function updateContact(req, res) {
  const { id, contactId } = req.params;
  res.json({ contact: await businesses.updateContact(id, contactId, req.body, req.user) });
}

export async function removeContact(req, res) {
  await businesses.deleteContact(req.params.id, req.params.contactId, req.user);
  res.status(204).end();
}
