import { z } from 'zod';
import { ACTIVITY_TYPES } from '../models/Activity.js';
import { BUSINESS_SOURCES, BUSINESS_STATUSES } from '../models/Business.js';
import { DOCUMENT_VISIBILITIES } from '../models/Document.js';
import { COMMISSION_STATUSES } from '../models/Commission.js';
import { REFERRAL_STATUSES } from '../models/Referral.js';
import { APPLICATION_STATUSES } from '../models/GrantApplication.js';
import { LEAD_STATUSES } from '../models/Lead.js';
import { PROJECT_STATUSES } from '../models/Project.js';
import { SERVICE_REQUEST_STATUSES, SERVICE_REQUEST_TYPES } from '../models/ServiceRequest.js';
import { TASK_PRIORITIES, TASK_STATUSES } from '../models/Task.js';
import { ROLES } from '../models/User.js';

const email = z.string().trim().toLowerCase().pipe(z.email().max(150));
const requiredText = (max) => z.string().trim().min(1).max(max);

const optionalText = (max) =>
  z
    .string()
    .trim()
    .max(max)
    .nullish()
    .transform((value) => value || null);
const optionalEmail = optionalText(150).refine(
  (value) => value === null || z.email().safeParse(value).success,
  'Invalid email'
);
const optionalPhone = optionalText(50).refine(
  (value) => value === null || /^\+?[\d\s()/-]{6,}$/.test(value),
  'Invalid phone number'
);

// bcrypt ignores everything after 72 bytes, so longer passwords are refused.
const newPassword = z
  .string()
  .min(8)
  .refine((value) => Buffer.byteLength(value) <= 72, 'Must be at most 72 bytes');

const account = z.object({
  fullName: z.string().trim().min(2).max(150),
  email,
  password: newPassword,
});

export const loginSchema = z.object({ email, password: z.string().min(1).max(200) });

export const employeeSchema = account;

export const partnerSchema = account.extend({
  referralCode: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z0-9-]{4,50}$/, 'Use 4-50 letters, numbers or hyphens')
    .optional(),
  companyName: optionalText(200),
  phone: optionalPhone,
  notes: optionalText(5000),
});

export const clientSchema = account.extend({ businessId: z.number().int().positive() });

export const accountUpdateSchema = z.object({
  fullName: account.shape.fullName,
  email,
  role: z.enum(['admin', 'employee']).optional(),
  password: z.literal('').or(newPassword).optional(),
  companyName: optionalText(200),
  phone: optionalPhone,
  notes: optionalText(5000),
});

export const accountStatusSchema = z.object({ isActive: z.boolean() });

const listFilters = {
  search: z.string().trim().max(200).optional(),
  page: z.coerce.number().int().min(1).max(100000).default(1),
};

export const accountFilterSchema = z.object({ ...listFilters, role: z.enum(ROLES).optional() });

export const businessFilterSchema = z.object({
  ...listFilters,
  status: z.enum(BUSINESS_STATUSES).optional(),
  source: z.enum(BUSINESS_SOURCES).optional(),
  sector: z.string().max(100).optional(),
  municipality: z.string().max(100).optional(),
});

export const businessSchema = z.object({
  name: requiredText(200),
  registrationNumber: optionalText(100),
  sector: requiredText(100),
  municipality: requiredText(100),
  address: optionalText(1000),
  phone: optionalPhone,
  email: optionalEmail,
  businessSize: z
    .enum(['1-9', '10-49', '50-249', '250+'])
    .nullish()
    .transform((value) => value ?? null),
  status: z.enum(BUSINESS_STATUSES),
  source: z.enum(BUSINESS_SOURCES),
  assignedEmployeeId: z
    .number()
    .int()
    .positive()
    .nullish()
    .transform((value) => value ?? null),
  notes: optionalText(5000),
});

export const businessImportSchema = z.object({
  rows: z.array(z.record(z.string(), z.unknown())).min(1).max(1000),
});

export const contactSchema = z.object({
  fullName: requiredText(150),
  position: optionalText(100),
  phone: optionalPhone,
  email: optionalEmail,
  notes: optionalText(5000),
});

const id = z.number().int().positive();
const optionalId = id.nullish().transform((value) => value ?? null);
const dateTime = z.iso.datetime({ offset: true }).transform((value) => new Date(value));
const idFilter = z.coerce.number().int().positive().optional();

export const leadSchema = z.object({
  businessId: id,
  contactId: optionalId,
  assignedEmployeeId: optionalId,
  title: requiredText(200),
  description: optionalText(5000),
  source: z
    .enum(BUSINESS_SOURCES)
    .nullish()
    .transform((value) => value ?? null),
  estimatedValue: z
    .number()
    .min(0)
    .max(9999999999.99)
    .nullish()
    .transform((value) => value ?? null),
  status: z.enum(LEAD_STATUSES),
  notes: optionalText(5000),
});
export const leadStatusSchema = leadSchema.pick({ status: true });
export const leadFilterSchema = z.object({
  search: listFilters.search,
  status: z.enum(LEAD_STATUSES).optional(),
  source: z.enum(BUSINESS_SOURCES).optional(),
  assignedEmployeeId: idFilter,
});

export const activitySchema = z.object({
  businessId: id,
  contactId: optionalId,
  type: z.enum(ACTIVITY_TYPES),
  title: requiredText(200),
  description: requiredText(5000),
  outcome: optionalText(5000),
  activityDate: dateTime,
});
export const activityFilterSchema = z.object({
  ...listFilters,
  type: z.enum(ACTIVITY_TYPES).optional(),
  businessId: idFilter,
  contactId: idFilter,
});

export const taskSchema = z.object({
  businessId: optionalId,
  contactId: optionalId,
  assignedUserId: optionalId,
  title: requiredText(200),
  description: optionalText(5000),
  dueDate: dateTime,
  priority: z.enum(TASK_PRIORITIES),
  status: z.enum(TASK_STATUSES),
});
export const taskStatusSchema = taskSchema.pick({ status: true });
export const taskFilterSchema = z.object({
  ...listFilters,
  id: idFilter,
  status: z.enum(TASK_STATUSES).optional(),
  priority: z.enum(TASK_PRIORITIES).optional(),
  assignedUserId: idFilter,
  overdue: z.literal('true').optional(),
  dueFrom: dateTime.optional(),
  dueTo: dateTime.optional(),
});

const optionalDate = z.iso
  .date()
  .nullish()
  .transform((value) => value ?? null);
const money = z.number().min(0).max(9999999999.99);
// Whole cents, because the database would silently round the rest.
const positiveMoney = money.positive().multipleOf(0.01);

const optionalMoney = money.nullish().transform((value) => value ?? null);
const inOrder = (low, high) => low === null || high === null || low <= high;

export const grantSchema = z
  .object({
    title: requiredText(200),
    institution: requiredText(200),
    description: optionalText(20000),
    amount: optionalMoney,
    minAmount: optionalMoney,
    maxAmount: optionalMoney,
    deadline: z.iso.date(),
    eligibilityCriteria: optionalText(20000),
    eligibleSectors: optionalText(2000).transform((value) => {
      const sectors = (value ?? '').split(',').map((sector) => sector.trim());
      return [...new Set(sectors.filter(Boolean))].join(',') || null;
    }),
    // Only http(s), so that a stored link can never run a script.
    sourceUrl: optionalText(500).refine(
      (value) => value === null || z.url({ protocol: /^https?$/ }).safeParse(value).success,
      'Invalid link'
    ),
    status: z.enum(['Open', 'Closed']),
  })
  .refine(({ minAmount, maxAmount }) => inOrder(minAmount, maxAmount), {
    path: ['maxAmount'],
    message: 'Must not be below the minimum',
  })
  .refine(({ minAmount, maxAmount, amount }) => inOrder(maxAmount ?? minAmount, amount), {
    path: ['amount'],
    message: 'Must not be below the limits per application',
  });
export const grantFilterSchema = z.object({
  ...listFilters,
  status: z.enum(['Open', 'Closed']).optional(),
  institution: z.string().max(200).optional(),
  sector: z.string().max(200).optional(),
});

export const applicationSchema = z.object({
  businessId: id,
  grantId: id,
  status: z.enum(APPLICATION_STATUSES),
  submissionDate: optionalDate,
  notes: optionalText(5000),
  clientNote: optionalText(5000),
});
export const applicationStatusSchema = applicationSchema.pick({ status: true });
export const applicationFilterSchema = z.object({
  ...listFilters,
  status: z.enum(APPLICATION_STATUSES).optional(),
  businessId: idFilter,
  grantId: idFilter,
});

const projectFields = z.object({
  businessId: id,
  assignedEmployeeId: optionalId,
  name: requiredText(200),
  description: optionalText(5000),
  startDate: optionalDate,
  deadline: optionalDate,
  status: z.enum(PROJECT_STATUSES),
  progress: z.number().int().min(0).max(100),
});
export const projectSchema = projectFields.refine(
  ({ startDate, deadline }) => !startDate || !deadline || deadline >= startDate,
  { path: ['deadline'], message: 'Must not be before the start date' }
);
export const projectStatusSchema = projectFields.pick({ status: true });
export const projectFilterSchema = z.object({
  ...listFilters,
  status: z.enum(PROJECT_STATUSES).optional(),
  businessId: idFilter,
  assignedEmployeeId: idFilter,
});

export const serviceRequestSchema = z.object({
  subject: requiredText(200),
  description: requiredText(5000),
  requestType: z.enum(SERVICE_REQUEST_TYPES),
});
export const requestStatusSchema = z.object({ status: z.enum(SERVICE_REQUEST_STATUSES) });
export const clientRequestFilterSchema = z.object({
  ...listFilters,
  status: z.enum(SERVICE_REQUEST_STATUSES).optional(),
});
export const requestFilterSchema = clientRequestFilterSchema.extend({ businessId: idFilter });

export const documentUploadSchema = z.object({
  fileName: z
    .string()
    .transform((value) => value.replace(/^.*[\\/]/, '').replace(/[\p{Cc}\p{Cf}]/gu, ''))
    .pipe(requiredText(255)),
  businessId: idFilter,
  projectId: idFilter,
  applicationId: idFilter,
  visibility: z.enum(DOCUMENT_VISIBILITIES).default('Internal'),
});
export const documentVisibilitySchema = z.object({ visibility: z.enum(DOCUMENT_VISIBILITIES) });
export const clientDocumentFilterSchema = z.object({ ...listFilters, applicationId: idFilter });
export const documentFilterSchema = z.object({
  ...listFilters,
  visibility: z.enum(DOCUMENT_VISIBILITIES).optional(),
  businessId: idFilter,
  applicationId: idFilter,
});

export const clientApplicationSchema = z.object({
  grantId: id,
  contactName: z.string().trim().min(2).max(150),
  contactEmail: email,
  contactPhone: optionalPhone.refine((value) => value !== null, 'Required'),
  reason: requiredText(5000),
  projectDescription: requiredText(5000),
  requestedAmount: positiveMoney,
});

export const clientGrantFilterSchema = z.object(listFilters);
export const clientProjectFilterSchema = projectFilterSchema.omit({
  businessId: true,
  assignedEmployeeId: true,
});
export const clientApplicationFilterSchema = applicationFilterSchema.omit({
  businessId: true,
  grantId: true,
});
export const notificationFilterSchema = z.object({
  page: listFilters.page,
  isRead: z.enum(['true', 'false']).optional(),
});

export const clientBusinessSchema = businessSchema.pick({ address: true, phone: true, email: true });
export const ownProfileSchema = account.pick({ fullName: true });
export const ownPasswordSchema = z.object({
  currentPassword: z.string().min(1).max(200),
  newPassword,
});

const referralFields = z.object({
  businessId: id,
  referralCode: z.string().trim().toUpperCase().min(1).max(50),
  referralDate: z.iso.date(),
  status: z.enum(REFERRAL_STATUSES),
  notes: optionalText(5000),
});
export const referralSchema = referralFields;
export const referralUpdateSchema = referralFields.omit({ businessId: true, referralCode: true });
export const referralStatusSchema = referralFields.pick({ status: true });
export const referralFilterSchema = z.object({
  ...listFilters,
  status: z.enum(REFERRAL_STATUSES).optional(),
});

export const commissionSchema = z.object({
  referralId: id,
  amount: positiveMoney,
  status: z.enum(COMMISSION_STATUSES),
  paymentDate: optionalDate,
  notes: optionalText(5000),
});
export const ownCommissionFilterSchema = z.object({
  ...listFilters,
  status: z.enum(COMMISSION_STATUSES).optional(),
});
export const commissionFilterSchema = ownCommissionFilterSchema.extend({ partnerId: idFilter });

export const partnerFilterSchema = z.object(listFilters);

export const partnerProfileSchema = partnerSchema.pick({
  fullName: true,
  companyName: true,
  phone: true,
});

export const reportFilterSchema = z
  .object({ from: z.iso.date().optional(), to: z.iso.date().optional() })
  .refine(({ from, to }) => !from || !to || from <= to, {
    path: ['to'],
    message: 'Must not be before the start',
  });

export const grantMatchSchema = z.object({ businessId: id });
