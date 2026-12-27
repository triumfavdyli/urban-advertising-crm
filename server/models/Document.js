import { DataTypes } from 'sequelize';
import { sequelize } from '../config/database.js';

export const DOCUMENT_VISIBILITIES = ['Internal', 'Client'];

export const Document = sequelize.define(
  'Document',
  {
    fileName: { type: DataTypes.STRING, allowNull: false },
    storagePath: { type: DataTypes.STRING(500), allowNull: false },
    mimeType: { type: DataTypes.STRING(100), allowNull: false },
    visibility: {
      type: DataTypes.ENUM(...DOCUMENT_VISIBILITIES),
      allowNull: false,
      defaultValue: 'Internal',
    },
  },
  { tableName: 'documents', updatedAt: false }
);
