const STATUSES = "'Draft','In Progress','Submitted','Approved','Rejected','Withdrawn'";

export const name = '003-grant-application-statuses';

export async function up({ context: sequelize }) {
  const columns = await sequelize.getQueryInterface().describeTable('grant_applications');
  if (!columns.status.type.toUpperCase().includes("'INTERESTED'")) return;

  await sequelize.query(
    `ALTER TABLE \`grant_applications\` MODIFY \`status\`
       ENUM('Interested','Preparing',${STATUSES}) NOT NULL DEFAULT 'Draft'`
  );
  await sequelize.query(
    `UPDATE \`grant_applications\`
     SET \`status\` = IF(\`status\` = 'Interested', 'Draft', 'In Progress')
     WHERE \`status\` IN ('Interested','Preparing')`
  );
  await sequelize.query(
    `ALTER TABLE \`grant_applications\`
       MODIFY \`status\` ENUM(${STATUSES}) NOT NULL DEFAULT 'Draft',
       ADD UNIQUE KEY \`business_grant\` (\`business_id\`, \`grant_id\`)`
  );
}
