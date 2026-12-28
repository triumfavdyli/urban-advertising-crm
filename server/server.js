import { setTimeout as wait } from 'node:timers/promises';
import app from './app.js';
import { sequelize } from './config/database.js';
import { env } from './config/env.js';
import { checkDatabase, describeError } from './utils/databaseStatus.js';

let stopping = false;

const server = app.listen(env.port, (error) => {
  if (error) {
    console.error(`Could not start the server: ${error.message}`);
    process.exit(1);
  }
  console.log(`API listening at http://localhost:${env.port}/api`);
  waitForDatabase();
});

// The server keeps running without a database: /api/health answers 503 until MySQL is
// available, so Render does not send visitors to a new version that cannot work.
async function waitForDatabase() {
  for (let delay = 2000; !stopping; delay = Math.min(delay * 2, 30000)) {
    try {
      await checkDatabase();
      console.log(`Ready. MySQL connected: ${env.db.name} on ${env.db.host}:${env.db.port}`);
      return;
    } catch (error) {
      console.error(`NOT READY. MySQL connection failed: ${describeError(error)}`);
      await wait(delay, undefined, { ref: false });
    }
  }
}

// Render sends SIGTERM before it stops an instance. Finish open requests and close the
// database connections, but do not wait longer than ten seconds.
function stop() {
  if (stopping) return;
  stopping = true;
  setTimeout(() => process.exit(1), 10000).unref();
  server.close(async () => {
    await sequelize.close().catch(() => {});
    process.exit(0);
  });
}

process.on('SIGTERM', stop);
process.on('SIGINT', stop);
