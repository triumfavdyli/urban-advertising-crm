import { DataTypes } from 'sequelize';
import { sequelize } from '../config/database.js';

export const REFERRAL_STATUSES = ['New', 'Contacted', 'Interested', 'Converted', 'Rejected'];

export const Referral = sequelize.define(
  'Referral',
  {
    referralDate: { type: DataTypes.DATEONLY, allowNull: false },
    status: { type: DataTypes.ENUM(...REFERRAL_STATUSES), allowNull: false, defaultValue: 'New' },
    notes: DataTypes.TEXT,
  },
  { tableName: 'referrals' }
);
