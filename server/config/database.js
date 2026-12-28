import { Sequelize } from 'sequelize';
import { env } from './env.js';

const { name, user, password, host, port, sslCa } = env.db;

// Every connection that leaves this machine is encrypted. MySQL 8 also requires this: its
// caching_sha2_password login only sends the password over TLS. Railway signs the server
// certificate with a CA that is unique to the database, so that CA comes from DB_SSL_CA.
// The host name is not compared, because MySQL's own certificates do not contain one.
const isLocal = ['localhost', '127.0.0.1', '::1'].includes(host);
const ssl = (sslCa || !isLocal) && {
  minVersion: 'TLSv1.2',
  rejectUnauthorized: true,
  ...(sslCa && { ca: sslCa }),
};

export const sequelize = new Sequelize(name, user, password, {
  host,
  port,
  dialect: 'mysql',
  logging: false,
  dialectOptions: {
    ...(ssl && { ssl }),
    connectTimeout: 5000,
    // Notices connections that the network dropped without telling us.
    keepAliveInitialDelay: 10000,
  },
  pool: {
    max: 5,
    min: 0,
    // Close unused connections ourselves, before a proxy on the way does.
    idle: 30000,
    // Answer before the website stops waiting (10 seconds).
    acquire: 8000,
  },
  // Only failures to connect are repeated. No statement has been sent at that point, so
  // nothing can be saved twice. Errors during a statement are SequelizeDatabaseErrors.
  retry: {
    max: 3,
    match: [/^SequelizeConnectionError: (Connection lost|read ECONNRESET)/],
    backoffBase: 200,
  },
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
