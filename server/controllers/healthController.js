import { checkDatabase, describeError } from '../utils/databaseStatus.js';

export async function getHealth(req, res) {
  res.set('Cache-Control', 'no-store');
  try {
    await checkDatabase();
    res.json({ status: 'ok', database: 'connected' });
  } catch (error) {
    console.error(`Database health check failed: ${describeError(error)}`);
    res.status(503).json({ status: 'error', database: 'disconnected' });
  }
}
