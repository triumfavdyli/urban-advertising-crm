const tables = [
  `CREATE TABLE IF NOT EXISTS \`users\` (
    \`id\` INT NOT NULL AUTO_INCREMENT,
    \`full_name\` VARCHAR(150) NOT NULL,
    \`email\` VARCHAR(150) NOT NULL,
    \`password\` VARCHAR(255) NOT NULL,
    \`role\` ENUM('admin','employee','client','partner') NOT NULL,
    \`is_active\` TINYINT(1) NOT NULL DEFAULT 1,
    \`created_at\` DATETIME NOT NULL,
    \`updated_at\` DATETIME NOT NULL,
    PRIMARY KEY (\`id\`),
    UNIQUE KEY \`email\` (\`email\`),
    KEY \`idx_users_role\` (\`role\`)
  )`,

  `CREATE TABLE IF NOT EXISTS \`businesses\` (
    \`id\` INT NOT NULL AUTO_INCREMENT,
    \`name\` VARCHAR(200) NOT NULL,
    \`registration_number\` VARCHAR(100) NULL,
    \`sector\` VARCHAR(100) NOT NULL,
    \`municipality\` VARCHAR(100) NOT NULL,
    \`address\` TEXT NULL,
    \`phone\` VARCHAR(50) NULL,
    \`email\` VARCHAR(150) NULL,
    \`business_size\` VARCHAR(50) NULL,
    \`status\` ENUM('Prospect','Lead','Active Client','Inactive') NOT NULL DEFAULT 'Prospect',
    \`source\` VARCHAR(100) NOT NULL,
    \`assigned_employee_id\` INT NULL,
    \`notes\` TEXT NULL,
    \`created_at\` DATETIME NOT NULL,
    \`updated_at\` DATETIME NOT NULL,
    PRIMARY KEY (\`id\`),
    UNIQUE KEY \`registration_number\` (\`registration_number\`),
    KEY \`idx_businesses_name\` (\`name\`),
    KEY \`idx_businesses_status\` (\`status\`),
    KEY \`idx_businesses_sector\` (\`sector\`),
    KEY \`idx_businesses_municipality\` (\`municipality\`),
    KEY \`idx_businesses_source\` (\`source\`),
    CONSTRAINT \`fk_businesses_assigned_employee\` FOREIGN KEY (\`assigned_employee_id\`) REFERENCES \`users\` (\`id\`) ON DELETE SET NULL
  )`,

  `CREATE TABLE IF NOT EXISTS \`client_profiles\` (
    \`id\` INT NOT NULL AUTO_INCREMENT,
    \`user_id\` INT NOT NULL,
    \`business_id\` INT NOT NULL,
    \`created_at\` DATETIME NOT NULL,
    PRIMARY KEY (\`id\`),
    UNIQUE KEY \`user_id\` (\`user_id\`),
    CONSTRAINT \`fk_client_profiles_user\` FOREIGN KEY (\`user_id\`) REFERENCES \`users\` (\`id\`),
    CONSTRAINT \`fk_client_profiles_business\` FOREIGN KEY (\`business_id\`) REFERENCES \`businesses\` (\`id\`)
  )`,

  `CREATE TABLE IF NOT EXISTS \`contacts\` (
    \`id\` INT NOT NULL AUTO_INCREMENT,
    \`business_id\` INT NOT NULL,
    \`full_name\` VARCHAR(150) NOT NULL,
    \`position\` VARCHAR(100) NULL,
    \`phone\` VARCHAR(50) NULL,
    \`email\` VARCHAR(150) NULL,
    \`notes\` TEXT NULL,
    \`created_at\` DATETIME NOT NULL,
    \`updated_at\` DATETIME NOT NULL,
    PRIMARY KEY (\`id\`),
    CONSTRAINT \`fk_contacts_business\` FOREIGN KEY (\`business_id\`) REFERENCES \`businesses\` (\`id\`)
  )`,

  `CREATE TABLE IF NOT EXISTS \`leads\` (
    \`id\` INT NOT NULL AUTO_INCREMENT,
    \`business_id\` INT NOT NULL,
    \`status\` ENUM('New','Contacted','Interested','Negotiation','Won','Lost') NOT NULL DEFAULT 'New',
    \`assigned_employee_id\` INT NOT NULL,
    \`notes\` TEXT NULL,
    \`created_at\` DATETIME NOT NULL,
    \`updated_at\` DATETIME NOT NULL,
    PRIMARY KEY (\`id\`),
    UNIQUE KEY \`business_id\` (\`business_id\`),
    KEY \`idx_leads_status\` (\`status\`),
    CONSTRAINT \`fk_leads_business\` FOREIGN KEY (\`business_id\`) REFERENCES \`businesses\` (\`id\`),
    CONSTRAINT \`fk_leads_assigned_employee\` FOREIGN KEY (\`assigned_employee_id\`) REFERENCES \`users\` (\`id\`)
  )`,

  `CREATE TABLE IF NOT EXISTS \`activities\` (
    \`id\` INT NOT NULL AUTO_INCREMENT,
    \`business_id\` INT NOT NULL,
    \`contact_id\` INT NULL,
    \`user_id\` INT NOT NULL,
    \`type\` ENUM('Call','Meeting','Email','Note','Other') NOT NULL,
    \`description\` TEXT NOT NULL,
    \`outcome\` TEXT NULL,
    \`activity_date\` DATETIME NOT NULL,
    \`created_at\` DATETIME NOT NULL,
    PRIMARY KEY (\`id\`),
    KEY \`idx_activities_business_date\` (\`business_id\`, \`activity_date\`),
    KEY \`idx_activities_date\` (\`activity_date\`),
    CONSTRAINT \`fk_activities_business\` FOREIGN KEY (\`business_id\`) REFERENCES \`businesses\` (\`id\`),
    CONSTRAINT \`fk_activities_contact\` FOREIGN KEY (\`contact_id\`) REFERENCES \`contacts\` (\`id\`) ON DELETE SET NULL,
    CONSTRAINT \`fk_activities_user\` FOREIGN KEY (\`user_id\`) REFERENCES \`users\` (\`id\`)
  )`,

  `CREATE TABLE IF NOT EXISTS \`tasks\` (
    \`id\` INT NOT NULL AUTO_INCREMENT,
    \`title\` VARCHAR(200) NOT NULL,
    \`description\` TEXT NULL,
    \`business_id\` INT NULL,
    \`assigned_user_id\` INT NOT NULL,
    \`created_by_id\` INT NOT NULL,
    \`due_date\` DATETIME NOT NULL,
    \`priority\` ENUM('Low','Medium','High') NOT NULL DEFAULT 'Medium',
    \`status\` ENUM('Pending','In Progress','Completed') NOT NULL DEFAULT 'Pending',
    \`created_at\` DATETIME NOT NULL,
    \`updated_at\` DATETIME NOT NULL,
    PRIMARY KEY (\`id\`),
    KEY \`idx_tasks_status_due\` (\`status\`, \`due_date\`),
    CONSTRAINT \`fk_tasks_business\` FOREIGN KEY (\`business_id\`) REFERENCES \`businesses\` (\`id\`) ON DELETE SET NULL,
    CONSTRAINT \`fk_tasks_assigned_user\` FOREIGN KEY (\`assigned_user_id\`) REFERENCES \`users\` (\`id\`),
    CONSTRAINT \`fk_tasks_created_by\` FOREIGN KEY (\`created_by_id\`) REFERENCES \`users\` (\`id\`)
  )`,

  `CREATE TABLE IF NOT EXISTS \`grants\` (
    \`id\` INT NOT NULL AUTO_INCREMENT,
    \`title\` VARCHAR(200) NOT NULL,
    \`institution\` VARCHAR(200) NOT NULL,
    \`description\` TEXT NULL,
    \`amount\` DECIMAL(12,2) NULL,
    \`currency\` VARCHAR(10) NOT NULL DEFAULT 'EUR',
    \`deadline\` DATE NULL,
    \`eligibility_criteria\` TEXT NULL,
    \`eligible_sectors\` TEXT NULL,
    \`source_url\` VARCHAR(500) NULL,
    \`status\` ENUM('Open','Closed','Draft') NOT NULL DEFAULT 'Draft',
    \`created_at\` DATETIME NOT NULL,
    \`updated_at\` DATETIME NOT NULL,
    PRIMARY KEY (\`id\`),
    KEY \`idx_grants_status_deadline\` (\`status\`, \`deadline\`),
    CONSTRAINT \`chk_grants_amount\` CHECK (\`amount\` >= 0)
  )`,

  `CREATE TABLE IF NOT EXISTS \`grant_applications\` (
    \`id\` INT NOT NULL AUTO_INCREMENT,
    \`business_id\` INT NOT NULL,
    \`grant_id\` INT NOT NULL,
    \`status\` ENUM('Interested','Preparing','Submitted','Approved','Rejected') NOT NULL DEFAULT 'Interested',
    \`submission_date\` DATE NULL,
    \`notes\` TEXT NULL,
    \`created_at\` DATETIME NOT NULL,
    \`updated_at\` DATETIME NOT NULL,
    PRIMARY KEY (\`id\`),
    KEY \`idx_grant_applications_status\` (\`status\`),
    CONSTRAINT \`fk_grant_applications_business\` FOREIGN KEY (\`business_id\`) REFERENCES \`businesses\` (\`id\`),
    CONSTRAINT \`fk_grant_applications_grant\` FOREIGN KEY (\`grant_id\`) REFERENCES \`grants\` (\`id\`)
  )`,

  `CREATE TABLE IF NOT EXISTS \`projects\` (
    \`id\` INT NOT NULL AUTO_INCREMENT,
    \`business_id\` INT NOT NULL,
    \`name\` VARCHAR(200) NOT NULL,
    \`description\` TEXT NULL,
    \`assigned_employee_id\` INT NOT NULL,
    \`start_date\` DATE NULL,
    \`deadline\` DATE NULL,
    \`status\` ENUM('Planned','In Progress','Completed','On Hold') NOT NULL DEFAULT 'Planned',
    \`progress\` INT NOT NULL DEFAULT 0,
    \`created_at\` DATETIME NOT NULL,
    \`updated_at\` DATETIME NOT NULL,
    PRIMARY KEY (\`id\`),
    KEY \`idx_projects_status\` (\`status\`),
    CONSTRAINT \`chk_projects_progress\` CHECK (\`progress\` BETWEEN 0 AND 100),
    CONSTRAINT \`fk_projects_business\` FOREIGN KEY (\`business_id\`) REFERENCES \`businesses\` (\`id\`),
    CONSTRAINT \`fk_projects_assigned_employee\` FOREIGN KEY (\`assigned_employee_id\`) REFERENCES \`users\` (\`id\`)
  )`,

  `CREATE TABLE IF NOT EXISTS \`documents\` (
    \`id\` INT NOT NULL AUTO_INCREMENT,
    \`business_id\` INT NOT NULL,
    \`project_id\` INT NULL,
    \`uploaded_by_id\` INT NOT NULL,
    \`file_name\` VARCHAR(255) NOT NULL,
    \`storage_path\` VARCHAR(500) NOT NULL,
    \`mime_type\` VARCHAR(100) NOT NULL,
    \`visibility\` ENUM('Internal','Client') NOT NULL DEFAULT 'Internal',
    \`created_at\` DATETIME NOT NULL,
    PRIMARY KEY (\`id\`),
    CONSTRAINT \`fk_documents_business\` FOREIGN KEY (\`business_id\`) REFERENCES \`businesses\` (\`id\`),
    CONSTRAINT \`fk_documents_project\` FOREIGN KEY (\`project_id\`) REFERENCES \`projects\` (\`id\`) ON DELETE SET NULL,
    CONSTRAINT \`fk_documents_uploaded_by\` FOREIGN KEY (\`uploaded_by_id\`) REFERENCES \`users\` (\`id\`)
  )`,

  `CREATE TABLE IF NOT EXISTS \`service_requests\` (
    \`id\` INT NOT NULL AUTO_INCREMENT,
    \`business_id\` INT NOT NULL,
    \`created_by_id\` INT NOT NULL,
    \`subject\` VARCHAR(200) NOT NULL,
    \`description\` TEXT NOT NULL,
    \`request_type\` VARCHAR(100) NOT NULL,
    \`status\` ENUM('New','In Progress','Resolved','Rejected') NOT NULL DEFAULT 'New',
    \`created_at\` DATETIME NOT NULL,
    \`updated_at\` DATETIME NOT NULL,
    PRIMARY KEY (\`id\`),
    KEY \`idx_service_requests_status\` (\`status\`),
    CONSTRAINT \`fk_service_requests_business\` FOREIGN KEY (\`business_id\`) REFERENCES \`businesses\` (\`id\`),
    CONSTRAINT \`fk_service_requests_created_by\` FOREIGN KEY (\`created_by_id\`) REFERENCES \`users\` (\`id\`)
  )`,

  `CREATE TABLE IF NOT EXISTS \`partners\` (
    \`id\` INT NOT NULL AUTO_INCREMENT,
    \`user_id\` INT NOT NULL,
    \`referral_code\` VARCHAR(50) NOT NULL,
    \`company_name\` VARCHAR(200) NULL,
    \`phone\` VARCHAR(50) NULL,
    \`notes\` TEXT NULL,
    \`created_at\` DATETIME NOT NULL,
    PRIMARY KEY (\`id\`),
    UNIQUE KEY \`user_id\` (\`user_id\`),
    UNIQUE KEY \`referral_code\` (\`referral_code\`),
    CONSTRAINT \`fk_partners_user\` FOREIGN KEY (\`user_id\`) REFERENCES \`users\` (\`id\`)
  )`,

  `CREATE TABLE IF NOT EXISTS \`referrals\` (
    \`id\` INT NOT NULL AUTO_INCREMENT,
    \`partner_id\` INT NOT NULL,
    \`business_id\` INT NOT NULL,
    \`referral_date\` DATE NOT NULL,
    \`status\` ENUM('New','Contacted','Converted','Rejected') NOT NULL DEFAULT 'New',
    \`notes\` TEXT NULL,
    \`created_at\` DATETIME NOT NULL,
    \`updated_at\` DATETIME NOT NULL,
    PRIMARY KEY (\`id\`),
    UNIQUE KEY \`partner_business\` (\`partner_id\`, \`business_id\`),
    KEY \`idx_referrals_status\` (\`status\`),
    CONSTRAINT \`fk_referrals_partner\` FOREIGN KEY (\`partner_id\`) REFERENCES \`partners\` (\`id\`),
    CONSTRAINT \`fk_referrals_business\` FOREIGN KEY (\`business_id\`) REFERENCES \`businesses\` (\`id\`)
  )`,

  `CREATE TABLE IF NOT EXISTS \`commissions\` (
    \`id\` INT NOT NULL AUTO_INCREMENT,
    \`partner_id\` INT NOT NULL,
    \`referral_id\` INT NOT NULL,
    \`amount\` DECIMAL(12,2) NOT NULL,
    \`currency\` VARCHAR(10) NOT NULL DEFAULT 'EUR',
    \`status\` ENUM('Pending','Approved','Paid') NOT NULL DEFAULT 'Pending',
    \`payment_date\` DATE NULL,
    \`notes\` TEXT NULL,
    \`created_at\` DATETIME NOT NULL,
    PRIMARY KEY (\`id\`),
    KEY \`idx_commissions_status\` (\`status\`),
    CONSTRAINT \`chk_commissions_amount\` CHECK (\`amount\` >= 0),
    CONSTRAINT \`fk_commissions_partner\` FOREIGN KEY (\`partner_id\`) REFERENCES \`partners\` (\`id\`),
    CONSTRAINT \`fk_commissions_referral\` FOREIGN KEY (\`referral_id\`) REFERENCES \`referrals\` (\`id\`)
  )`,

  `CREATE TABLE IF NOT EXISTS \`notifications\` (
    \`id\` INT NOT NULL AUTO_INCREMENT,
    \`user_id\` INT NOT NULL,
    \`title\` VARCHAR(200) NOT NULL,
    \`message\` TEXT NOT NULL,
    \`is_read\` TINYINT(1) NOT NULL DEFAULT 0,
    \`created_at\` DATETIME NOT NULL,
    PRIMARY KEY (\`id\`),
    KEY \`idx_notifications_user_read\` (\`user_id\`, \`is_read\`),
    CONSTRAINT \`fk_notifications_user\` FOREIGN KEY (\`user_id\`) REFERENCES \`users\` (\`id\`)
  )`,

  `CREATE TABLE IF NOT EXISTS \`audit_logs\` (
    \`id\` INT NOT NULL AUTO_INCREMENT,
    \`user_id\` INT NULL,
    \`action\` VARCHAR(100) NOT NULL,
    \`entity_type\` VARCHAR(100) NOT NULL,
    \`entity_id\` INT NULL,
    \`description\` TEXT NULL,
    \`created_at\` DATETIME NOT NULL,
    PRIMARY KEY (\`id\`),
    KEY \`idx_audit_logs_entity\` (\`entity_type\`, \`entity_id\`),
    KEY \`idx_audit_logs_created\` (\`created_at\`),
    CONSTRAINT \`fk_audit_logs_user\` FOREIGN KEY (\`user_id\`) REFERENCES \`users\` (\`id\`) ON DELETE SET NULL
  )`,
];

export const name = '001-initial-schema';

export async function up({ context: sequelize }) {
  for (const sql of tables) {
    await sequelize.query(`${sql} ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`);
  }
}
