import { DataTypes } from 'sequelize';
import { sequelize } from '../config/database.js';

export const Partner = sequelize.define(
  'Partner',
  {
    referralCode: { type: DataTypes.STRING(50), allowNull: false, unique: true },
    companyName: DataTypes.STRING(200),
    phone: DataTypes.STRING(50),
    notes: DataTypes.TEXT,
  },
  { tableName: 'partners', updatedAt: false }
);
