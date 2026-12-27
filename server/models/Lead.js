import { DataTypes } from 'sequelize';
import { sequelize } from '../config/database.js';
import { BUSINESS_SOURCES } from './Business.js';

export const LEAD_STATUSES = ['New', 'Contacted', 'Interested', 'Negotiation', 'Won', 'Lost'];

export const Lead = sequelize.define(
  'Lead',
  {
    title: DataTypes.STRING(200),
    description: DataTypes.TEXT,
    source: { type: DataTypes.STRING(100), validate: { isIn: [BUSINESS_SOURCES] } },
    estimatedValue: { type: DataTypes.DECIMAL(12, 2), validate: { min: 0 } },
    status: { type: DataTypes.ENUM(...LEAD_STATUSES), allowNull: false, defaultValue: 'New' },
    notes: DataTypes.TEXT,
  },
  { tableName: 'leads' }
);
