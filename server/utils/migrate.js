// Applies migrations that have not run yet. Run with: npm run db:migrate
// Applied migrations are recorded in the sequelize_meta table.
// There is deliberately no "undo" command, because it would drop tables.
import { SequelizeStorage, Umzug } from 'umzug';
import { sequelize } from '../config/database.js';
import * as initialSchema from '../migrations/001-initial-schema.js';
import * as phase5Fields from '../migrations/002-lead-activity-task-fields.js';
import * as applicationStatuses from '../migrations/003-grant-application-statuses.js';
import * as clientPortal from '../migrations/004-client-portal-fields.js';
import * as clientAnswers from '../migrations/005-client-application-answers.js';
import * as partnerPortal from '../migrations/006-grant-limits-referral-status.js';
import * as notificationRecords from '../migrations/007-notification-records.js';

const migrator = new Umzug({
  migrations: [
    initialSchema,
    phase5Fields,
    applicationStatuses,
    clientPortal,
    clientAnswers,
    partnerPortal,
    notificationRecords,
  ],
  context: sequelize,
  storage: new SequelizeStorage({ sequelize }),
  logger: undefined,
});

try {
  const applied = await migrator.up();
  console.log(
    applied.length > 0
      ? `Applied: ${applied.map((migration) => migration.name).join(', ')}`
      : 'Database is already up to date.'
  );
} catch (error) {
  console.error('Migration failed:', error.message);
  process.exitCode = 1;
} finally {
  await sequelize.close();
}
