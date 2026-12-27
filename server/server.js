import app from './app.js';
import { sequelize } from './config/database.js';
import { env } from './config/env.js';

try {
  await sequelize.authenticate();
  console.log(`MySQL connected: ${env.db.name} on ${env.db.host}:${env.db.port}`);
} catch (error) {
  // Keep running: /api/health reports the problem and recovers when MySQL starts.
  console.error(`MySQL connection failed: ${error.message}`);
}

app.listen(env.port, (error) => {
  if (error) {
    console.error(`Could not start the server: ${error.message}`);
    process.exit(1);
  }
  console.log(`API running at http://localhost:${env.port}/api`);
});
