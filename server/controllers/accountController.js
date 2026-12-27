import * as accounts from '../services/accountService.js';

export async function createEmployee(req, res) {
  res.status(201).json(await accounts.createEmployee(req.body, req.user));
}

export async function createPartner(req, res) {
  res.status(201).json(await accounts.createPartner(req.body, req.user));
}

export async function createClient(req, res) {
  res.status(201).json(await accounts.createClient(req.body, req.user));
}

export async function listAccounts(req, res) {
  res.json(await accounts.listAccounts(req.filters));
}

export async function updateAccount(req, res) {
  res.json({ user: await accounts.updateAccount(req.params.id, req.body, req.user) });
}

export async function setAccountActive(req, res) {
  const { isActive } = req.body;
  res.json({ user: await accounts.setAccountActive(req.params.id, isActive, req.user) });
}

export async function deleteAccount(req, res) {
  await accounts.deleteAccount(req.params.id, req.user);
  res.status(204).end();
}
