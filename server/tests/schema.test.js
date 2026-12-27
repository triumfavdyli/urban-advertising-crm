import assert from 'node:assert/strict';
import { after, test } from 'node:test';
import { QueryTypes } from 'sequelize';
import { env } from '../config/env.js';
import { sequelize } from '../config/database.js';
import * as models from '../models/index.js';

after(() => sequelize.close());

const select = (sql, replacements) =>
  sequelize.query(sql, { type: QueryTypes.SELECT, replacements: { db: env.db.name, ...replacements } });

test('every model matches the columns of its table', async () => {
  assert.equal(Object.keys(models).length, 17);
  for (const model of Object.values(models)) {
    const columns = await sequelize.getQueryInterface().describeTable(model.tableName);
    const attributes = Object.values(model.getAttributes());
    assert.deepEqual(
      attributes.map((attribute) => attribute.field).sort(),
      Object.keys(columns).sort(),
      model.tableName
    );
    for (const attribute of attributes) {
      const column = columns[attribute.field];
      const label = `${model.tableName}.${attribute.field}`;
      if (!attribute.primaryKey) {
        assert.equal(attribute.allowNull !== false, column.allowNull, `${label} nullability`);
      }
      if (attribute.type.key === 'ENUM') {
        const values = attribute.type.values.map((value) => `'${value}'`).join(',');
        assert.equal(column.type.toUpperCase(), `ENUM(${values})`.toUpperCase(), label);
      }
    }
  }
});

test('every model relationship has a matching foreign key', async () => {
  const rows = await select(
    `SELECT CONCAT(table_name, '.', column_name, '>', referenced_table_name) AS link
     FROM information_schema.key_column_usage
     WHERE table_schema = :db AND referenced_table_name IS NOT NULL`
  );
  const expected = Object.values(models).flatMap((model) =>
    Object.values(model.associations)
      .filter((association) => association.associationType === 'BelongsTo')
      .map(
        (association) =>
          `${model.tableName}.${association.identifierField}>${association.target.tableName}`
      )
  );
  assert.equal(expected.length, 32);
  assert.deepEqual(rows.map((row) => row.link).sort(), expected.sort());
});

test('relationships can be loaded in both directions', async () => {
  for (const model of Object.values(models)) {
    for (const alias of Object.keys(model.associations)) {
      await model.findOne({ include: alias });
    }
  }
});

test('the database rejects invalid data', async () => {
  const transaction = await sequelize.transaction();
  const now = new Date();
  const insert = (table, values) =>
    sequelize.getQueryInterface().bulkInsert(table, [{ ...values, created_at: now }], { transaction });
  try {
    const user = await models.User.create(
      { fullName: 'T', email: `schema-${now.getTime()}@test.example`, password: 'x', role: 'employee' },
      { transaction }
    );
    const business = await models.Business.create(
      { name: 'T', sector: 'T', municipality: 'T', source: 'Other' },
      { transaction }
    );
    const project = {
      business_id: business.id,
      assigned_employee_id: user.id,
      name: 'T',
      updated_at: now,
    };
    const partner = await models.Partner.create(
      { userId: user.id, referralCode: `T-${now.getTime()}` },
      { transaction }
    );
    const referral = {
      partner_id: partner.id,
      business_id: business.id,
      referral_date: '2026-01-01',
      updated_at: now,
    };

    await assert.rejects(insert('projects', { ...project, progress: 101 }), /chk_projects_progress/);
    await assert.rejects(insert('projects', { ...project, status: 'Wrong' }), /truncated/);
    await assert.rejects(insert('projects', { ...project, business_id: 0 }), /foreign key/i);
    await insert('referrals', referral);
    await assert.rejects(insert('referrals', referral), { name: 'SequelizeUniqueConstraintError' });
    await assert.rejects(user.destroy({ transaction }), /foreign key/i);
  } finally {
    await transaction.rollback();
  }
});
