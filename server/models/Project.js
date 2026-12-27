import { DataTypes } from 'sequelize';
import { sequelize } from '../config/database.js';

export const PROJECT_STATUSES = ['Planned', 'In Progress', 'Completed', 'On Hold'];

export const Project = sequelize.define(
  'Project',
  {
    name: { type: DataTypes.STRING(200), allowNull: false },
    description: DataTypes.TEXT,
    startDate: DataTypes.DATEONLY,
    deadline: DataTypes.DATEONLY,
    status: {
      type: DataTypes.ENUM(...PROJECT_STATUSES),
      allowNull: false,
      defaultValue: 'Planned',
    },
    progress: {
      type: DataTypes.INTEGER,
      allowNull: false,
      defaultValue: 0,
      validate: { isInt: true, min: 0, max: 100 },
    },
  },
  { tableName: 'projects' }
);
