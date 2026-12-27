const contactKey = (table) =>
  `ADD CONSTRAINT \`fk_${table}_contact\` FOREIGN KEY (\`contact_id\`)
     REFERENCES \`contacts\` (\`id\`) ON DELETE SET NULL`;

const changes = {
  leads: [
    'ADD COLUMN `title` VARCHAR(200) NULL AFTER `business_id`',
    'ADD COLUMN `contact_id` INT NULL AFTER `title`',
    'ADD COLUMN `description` TEXT NULL AFTER `contact_id`',
    'ADD COLUMN `source` VARCHAR(100) NULL AFTER `description`',
    'ADD COLUMN `estimated_value` DECIMAL(12,2) NULL AFTER `source`',
    'ADD KEY `idx_leads_source` (`source`)',
    'ADD CONSTRAINT `chk_leads_estimated_value` CHECK (`estimated_value` >= 0)',
    contactKey('leads'),
  ],
  activities: ['ADD COLUMN `title` VARCHAR(200) NULL AFTER `type`'],
  tasks: ['ADD COLUMN `contact_id` INT NULL AFTER `business_id`', contactKey('tasks')],
};

export const name = '002-lead-activity-task-fields';

export async function up({ context: sequelize }) {
  for (const [table, parts] of Object.entries(changes)) {
    const columns = await sequelize.getQueryInterface().describeTable(table);
    const firstColumn = parts[0].match(/COLUMN `(\w+)`/)[1];
    if (!columns[firstColumn]) {
      await sequelize.query(`ALTER TABLE \`${table}\` ${parts.join(', ')}`);
    }
  }
}
