import { ConnectionError } from 'sequelize';
import { sequelize } from '../config/database.js';

const LOST = ['PROTOCOL_CONNECTION_LOST', 'ECONNRESET', 'EPIPE', 'ETIMEDOUT'];

export const isConnectionError = (error) =>
  error instanceof ConnectionError || LOST.includes(error?.original?.code);

// Render waits five seconds for a health check, so a silent database counts as unavailable sooner.
export async function checkDatabase(timeoutMs = 4000) {
  let timer;
  const timeout = new Promise((resolve, reject) => {
    timer = setTimeout(() => reject(new Error(`No answer within ${timeoutMs} ms`)), timeoutMs);
  });
  try {
    await Promise.race([sequelize.authenticate(), timeout]);
  } finally {
    clearTimeout(timer);
  }
}

export function describeError(error) {
  const code = error.original?.code;
  const hint = /certificate/i.test(error.message)
    ? ' (set DB_SSL_CA to the ca.pem of the MySQL server, see README.md)'
    : '';
  return `${code ? `${code}: ` : ''}${error.message}${hint}`;
}
