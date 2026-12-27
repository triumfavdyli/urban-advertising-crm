export const name = '007-notification-records';

export async function up({ context: sequelize }) {
  const columns = await sequelize.getQueryInterface().describeTable('notifications');
  if (!columns.entity_type) {
    await sequelize.query(
      `ALTER TABLE \`notifications\`
         ADD COLUMN \`entity_type\` VARCHAR(100) NULL AFTER \`message\`,
         ADD COLUMN \`entity_id\` INT NULL AFTER \`entity_type\``
    );
  }
}
