import { Activity } from './Activity.js';
import { AuditLog } from './AuditLog.js';
import { Business } from './Business.js';
import { ClientProfile } from './ClientProfile.js';
import { Commission } from './Commission.js';
import { Contact } from './Contact.js';
import { Document } from './Document.js';
import { Grant } from './Grant.js';
import { GrantApplication } from './GrantApplication.js';
import { Lead } from './Lead.js';
import { Notification } from './Notification.js';
import { Partner } from './Partner.js';
import { Project } from './Project.js';
import { Referral } from './Referral.js';
import { ServiceRequest } from './ServiceRequest.js';
import { Task } from './Task.js';
import { User } from './User.js';

function link(Parent, childAlias, Child, parentAlias, key, { one = false, optional = false } = {}) {
  const foreignKey = { name: key, allowNull: optional };
  Child.belongsTo(Parent, { as: parentAlias, foreignKey: { ...foreignKey } });
  const options = { as: childAlias, foreignKey: { ...foreignKey } };
  if (one) Parent.hasOne(Child, options);
  else Parent.hasMany(Child, options);
}

const one = true;
const optional = true;

link(User, 'assignedBusinesses', Business, 'assignedEmployee', 'assignedEmployeeId', { optional });
link(User, 'clientProfile', ClientProfile, 'user', 'userId', { one });
link(User, 'partner', Partner, 'user', 'userId', { one });
link(User, 'assignedLeads', Lead, 'assignedEmployee', 'assignedEmployeeId');
link(User, 'activities', Activity, 'user', 'userId');
link(User, 'assignedTasks', Task, 'assignedUser', 'assignedUserId');
link(User, 'createdTasks', Task, 'createdBy', 'createdById');
link(User, 'assignedProjects', Project, 'assignedEmployee', 'assignedEmployeeId');
link(User, 'uploadedDocuments', Document, 'uploadedBy', 'uploadedById');
link(User, 'serviceRequests', ServiceRequest, 'createdBy', 'createdById');
link(User, 'submittedApplications', GrantApplication, 'submittedBy', 'submittedById', { optional });
link(User, 'notifications', Notification, 'user', 'userId');
link(User, 'auditLogs', AuditLog, 'user', 'userId', { optional });

link(Business, 'clientProfiles', ClientProfile, 'business', 'businessId');
link(Business, 'contacts', Contact, 'business', 'businessId');
link(Business, 'lead', Lead, 'business', 'businessId', { one });
link(Business, 'activities', Activity, 'business', 'businessId');
link(Business, 'tasks', Task, 'business', 'businessId', { optional });
link(Business, 'grantApplications', GrantApplication, 'business', 'businessId');
link(Business, 'projects', Project, 'business', 'businessId');
link(Business, 'documents', Document, 'business', 'businessId');
link(Business, 'serviceRequests', ServiceRequest, 'business', 'businessId');
link(Business, 'referrals', Referral, 'business', 'businessId');

link(Contact, 'leads', Lead, 'contact', 'contactId', { optional });
link(Contact, 'tasks', Task, 'contact', 'contactId', { optional });
link(Contact, 'activities', Activity, 'contact', 'contactId', { optional });
link(Grant, 'applications', GrantApplication, 'grant', 'grantId');
link(Project, 'documents', Document, 'project', 'projectId', { optional });
link(GrantApplication, 'documents', Document, 'application', 'applicationId', { optional });
link(Partner, 'referrals', Referral, 'partner', 'partnerId');
link(Partner, 'commissions', Commission, 'partner', 'partnerId');
link(Referral, 'commissions', Commission, 'referral', 'referralId');

export {
  Activity,
  AuditLog,
  Business,
  ClientProfile,
  Commission,
  Contact,
  Document,
  Grant,
  GrantApplication,
  Lead,
  Notification,
  Partner,
  Project,
  Referral,
  ServiceRequest,
  Task,
  User,
};
