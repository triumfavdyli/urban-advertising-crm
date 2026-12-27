import { DataTypes } from 'sequelize';
import { sequelize } from '../config/database.js';

export const SERVICE_REQUEST_STATUSES = ['New', 'In Progress', 'Resolved', 'Rejected'];
export const SERVICE_REQUEST_TYPES = ['Project', 'Grant', 'Marketing', 'Business Information', 'Other'];

export const ServiceRequest = sequelize.define(
  'ServiceRequest',
  {
    subject: { type: DataTypes.STRING(200), allowNull: false },
    description: { type: DataTypes.TEXT, allowNull: false },
    requestType: { type: DataTypes.STRING(100), allowNull: false },
    status: {
      type: DataTypes.ENUM(...SERVICE_REQUEST_STATUSES),
      allowNull: false,
      defaultValue: 'New',
    },
  },
  { tableName: 'service_requests' }
);
