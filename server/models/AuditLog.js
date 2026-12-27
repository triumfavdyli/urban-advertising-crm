import { DataTypes } from 'sequelize';
import { sequelize } from '../config/database.js';

export const AuditLog = sequelize.define(
  'AuditLog',
  {
    action: { type: DataTypes.STRING(100), allowNull: false },
    entityType: { type: DataTypes.STRING(100), allowNull: false },
    entityId: DataTypes.INTEGER,
    description: DataTypes.TEXT,
  },
  { tableName: 'audit_logs', updatedAt: false }
);
