import { sequelize } from '../config/database.js';

export const ClientProfile = sequelize.define(
  'ClientProfile',
  {},
  { tableName: 'client_profiles', updatedAt: false }
);
