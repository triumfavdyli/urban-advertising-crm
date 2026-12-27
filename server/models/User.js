import { DataTypes } from 'sequelize';
import { sequelize } from '../config/database.js';

export const ROLES = ['admin', 'employee', 'client', 'partner'];

export const User = sequelize.define(
  'User',
  {
    fullName: { type: DataTypes.STRING(150), allowNull: false },
    email: { type: DataTypes.STRING(150), allowNull: false, unique: true },
    password: { type: DataTypes.STRING, allowNull: false },
    passwordChangedAt: DataTypes.DATE,
    role: { type: DataTypes.ENUM(...ROLES), allowNull: false },
    isActive: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true },
  },
  {
    tableName: 'users',
    defaultScope: { attributes: { exclude: ['password'] } },
    scopes: { withPassword: {} },
  }
);

User.prototype.toJSON = function toJSON() {
  const { password, passwordChangedAt, ...safe } = this.get({ plain: true });
  return safe;
};
