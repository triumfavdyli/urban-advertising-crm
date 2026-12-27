import { DataTypes } from 'sequelize';
import { sequelize } from '../config/database.js';

export const BUSINESS_STATUSES = ['Prospect', 'Lead', 'Active Client', 'Inactive'];
export const BUSINESS_SOURCES = [
  'Partner',
  'Referral',
  'Website',
  'Social Media',
  'Campaign',
  'Direct Contact',
  'Other',
];

export const Business = sequelize.define(
  'Business',
  {
    name: { type: DataTypes.STRING(200), allowNull: false },
    registrationNumber: { type: DataTypes.STRING(100), unique: true },
    sector: { type: DataTypes.STRING(100), allowNull: false },
    municipality: { type: DataTypes.STRING(100), allowNull: false },
    address: DataTypes.TEXT,
    phone: DataTypes.STRING(50),
    email: DataTypes.STRING(150),
    businessSize: DataTypes.STRING(50),
    status: {
      type: DataTypes.ENUM(...BUSINESS_STATUSES),
      allowNull: false,
      defaultValue: 'Prospect',
    },
    source: {
      type: DataTypes.STRING(100),
      allowNull: false,
      validate: { isIn: [BUSINESS_SOURCES] },
    },
    notes: DataTypes.TEXT,
  },
  { tableName: 'businesses' }
);
