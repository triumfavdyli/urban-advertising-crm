import { DataTypes } from 'sequelize';
import { sequelize } from '../config/database.js';

export const GRANT_STATUSES = ['Open', 'Closed', 'Draft'];

export const Grant = sequelize.define(
  'Grant',
  {
    title: { type: DataTypes.STRING(200), allowNull: false },
    institution: { type: DataTypes.STRING(200), allowNull: false },
    description: DataTypes.TEXT,
    amount: { type: DataTypes.DECIMAL(12, 2), validate: { min: 0 } },
    minAmount: DataTypes.DECIMAL(12, 2),
    maxAmount: DataTypes.DECIMAL(12, 2),
    currency: { type: DataTypes.STRING(10), allowNull: false, defaultValue: 'EUR' },
    deadline: DataTypes.DATEONLY,
    eligibilityCriteria: DataTypes.TEXT,
    eligibleSectors: DataTypes.TEXT,
    sourceUrl: DataTypes.STRING(500),
    status: { type: DataTypes.ENUM(...GRANT_STATUSES), allowNull: false, defaultValue: 'Draft' },
  },
  { tableName: 'grants' }
);
