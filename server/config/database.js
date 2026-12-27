import { Sequelize } from 'sequelize';
import { env } from './env.js';

const { name, user, password, host, port } = env.db;

export const sequelize = new Sequelize(name, user, password, {
  host,
  port,
  dialect: 'mysql',
  logging: false,
  define: {
    underscored: true,
    charset: 'utf8mb4',
  },
  hooks: {
    // XAMPP's MariaDB is not strict by default: it silently stores an invalid
    // ENUM value as ''. This makes it reject bad data, for our connections only.
    async afterConnect(connection) {
      await connection
        .promise()
        .query("SET SESSION sql_mode = CONCAT(@@sql_mode, ',STRICT_TRANS_TABLES')");
    },
  },
});
