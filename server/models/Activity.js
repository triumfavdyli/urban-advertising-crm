import { DataTypes } from 'sequelize';
import { sequelize } from '../config/database.js';

export const ACTIVITY_TYPES = ['Call', 'Meeting', 'Email', 'Note', 'Other'];

export const Activity = sequelize.define(
  'Activity',
  {
    type: { type: DataTypes.ENUM(...ACTIVITY_TYPES), allowNull: false },
    title: DataTypes.STRING(200),
    description: { type: DataTypes.TEXT, allowNull: false },
    outcome: DataTypes.TEXT,
    activityDate: { type: DataTypes.DATE, allowNull: false },
  },
  { tableName: 'activities', updatedAt: false }
);
