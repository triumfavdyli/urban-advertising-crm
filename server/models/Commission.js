import { DataTypes } from 'sequelize';
import { sequelize } from '../config/database.js';

export const COMMISSION_STATUSES = ['Pending', 'Approved', 'Paid'];

export const Commission = sequelize.define(
  'Commission',
  {
    amount: { type: DataTypes.DECIMAL(12, 2), allowNull: false, validate: { min: 0 } },
    currency: { type: DataTypes.STRING(10), allowNull: false, defaultValue: 'EUR' },
    status: {
      type: DataTypes.ENUM(...COMMISSION_STATUSES),
      allowNull: false,
      defaultValue: 'Pending',
    },
    paymentDate: DataTypes.DATEONLY,
    notes: DataTypes.TEXT,
  },
  { tableName: 'commissions', updatedAt: false }
);
