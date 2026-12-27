export const name = '006-grant-limits-referral-status';

export async function up({ context: sequelize }) {
  const describe = (table) => sequelize.getQueryInterface().describeTable(table);

  if (!(await describe('grants')).min_amount) {
    await sequelize.query(
      `ALTER TABLE \`grants\`
         ADD COLUMN \`min_amount\` DECIMAL(12,2) NULL AFTER \`amount\`,
         ADD COLUMN \`max_amount\` DECIMAL(12,2) NULL AFTER \`min_amount\``
    );
  }
  if (!(await describe('referrals')).status.type.toUpperCase().includes("'INTERESTED'")) {
    await sequelize.query(
      `ALTER TABLE \`referrals\` MODIFY \`status\`
         ENUM('New','Contacted','Interested','Converted','Rejected') NOT NULL DEFAULT 'New'`
    );
  }
}
