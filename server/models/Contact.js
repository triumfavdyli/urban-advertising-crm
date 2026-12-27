import { DataTypes } from 'sequelize';
import { sequelize } from '../config/database.js';

export const Contact = sequelize.define(
  'Contact',
  {
    fullName: { type: DataTypes.STRING(150), allowNull: false },
    position: DataTypes.STRING(100),
    phone: DataTypes.STRING(50),
    email: DataTypes.STRING(150),
    notes: DataTypes.TEXT,
  },
  { tableName: 'contacts' }
);
