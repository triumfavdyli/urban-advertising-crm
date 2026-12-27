import { DataTypes } from 'sequelize';
import { sequelize } from '../config/database.js';

export const TASK_PRIORITIES = ['Low', 'Medium', 'High'];
export const TASK_STATUSES = ['Pending', 'In Progress', 'Completed'];

export const Task = sequelize.define(
  'Task',
  {
    title: { type: DataTypes.STRING(200), allowNull: false },
    description: DataTypes.TEXT,
    dueDate: { type: DataTypes.DATE, allowNull: false },
    priority: {
      type: DataTypes.ENUM(...TASK_PRIORITIES),
      allowNull: false,
      defaultValue: 'Medium',
    },
    status: { type: DataTypes.ENUM(...TASK_STATUSES), allowNull: false, defaultValue: 'Pending' },
  },
  { tableName: 'tasks' }
);
