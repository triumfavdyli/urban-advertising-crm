import { DataTypes } from 'sequelize';
import { sequelize } from '../config/database.js';

export const APPLICATION_STATUSES = [
  'Draft',
  'In Progress',
  'Submitted',
  'Approved',
  'Rejected',
  'Withdrawn',
];

export const GrantApplication = sequelize.define(
  'GrantApplication',
  {
    status: {
      type: DataTypes.ENUM(...APPLICATION_STATUSES),
      allowNull: false,
      defaultValue: 'Draft',
    },
    submissionDate: DataTypes.DATEONLY,
    contactName: DataTypes.STRING(150),
    contactEmail: DataTypes.STRING(150),
    contactPhone: DataTypes.STRING(50),
    reason: DataTypes.TEXT,
    projectDescription: DataTypes.TEXT,
    requestedAmount: DataTypes.DECIMAL(12, 2),
    notes: DataTypes.TEXT,
    clientNote: DataTypes.TEXT,
  },
  { tableName: 'grant_applications' }
);
