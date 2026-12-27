export const name = '004-client-portal-fields';

export async function up({ context: sequelize }) {
  const missing = async (table, column) =>
    !(await sequelize.getQueryInterface().describeTable(table))[column];

  if (await missing('grant_applications', 'client_note')) {
    await sequelize.query(
      'ALTER TABLE `grant_applications` ADD COLUMN `client_note` TEXT NULL AFTER `notes`'
    );
  }
  if (await missing('documents', 'application_id')) {
    await sequelize.query(
      `ALTER TABLE \`documents\`
         ADD COLUMN \`application_id\` INT NULL AFTER \`project_id\`,
         ADD CONSTRAINT \`fk_documents_application\` FOREIGN KEY (\`application_id\`)
           REFERENCES \`grant_applications\` (\`id\`) ON DELETE SET NULL`
    );
  }
  if (await missing('users', 'password_changed_at')) {
    await sequelize.query(
      'ALTER TABLE `users` ADD COLUMN `password_changed_at` DATETIME NULL AFTER `password`'
    );
  }
}
