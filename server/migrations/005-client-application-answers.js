export const name = '005-client-application-answers';

export async function up({ context: sequelize }) {
  const columns = await sequelize.getQueryInterface().describeTable('grant_applications');
  if (columns.submitted_by_id) return;

  await sequelize.query(
    `ALTER TABLE \`grant_applications\`
       ADD COLUMN \`submitted_by_id\` INT NULL AFTER \`grant_id\`,
       ADD COLUMN \`contact_name\` VARCHAR(150) NULL AFTER \`submission_date\`,
       ADD COLUMN \`contact_email\` VARCHAR(150) NULL AFTER \`contact_name\`,
       ADD COLUMN \`contact_phone\` VARCHAR(50) NULL AFTER \`contact_email\`,
       ADD COLUMN \`reason\` TEXT NULL AFTER \`contact_phone\`,
       ADD COLUMN \`project_description\` TEXT NULL AFTER \`reason\`,
       ADD COLUMN \`requested_amount\` DECIMAL(12,2) NULL AFTER \`project_description\`,
       ADD CONSTRAINT \`fk_grant_applications_submitted_by\` FOREIGN KEY (\`submitted_by_id\`)
         REFERENCES \`users\` (\`id\`) ON DELETE SET NULL`
  );
}
