import { QueryTypes } from 'sequelize';
import { sequelize } from '../config/database.js';

try {
  const [info] = await sequelize.query(
    `SELECT DATABASE() AS db, @@port AS port, VERSION() AS version,
       (SELECT COUNT(*) FROM information_schema.tables WHERE table_schema = DATABASE()) AS tableCount`,
    { type: QueryTypes.SELECT }
  );
  console.log('Connection successful:', info);
} catch (error) {
  console.error('Connection failed:', error.message);
  process.exitCode = 1;
} finally {
  await sequelize.close();
}
