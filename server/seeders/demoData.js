import { env } from '../config/env.js';
import { sequelize } from '../config/database.js';
import {
  Activity,
  Business,
  Contact,
  Lead,
  Project,
  Task,
  User,
} from '../models/index.js';
import { hashPassword } from '../utils/password.js';

const DAY = 24 * 60 * 60 * 1000;
const inDays = (days) => new Date(Date.now() + days * DAY);
const dateInDays = (days) => inDays(days).toISOString().slice(0, 10);

const records = [
  {
    code: '0001', employee: 1, lead: 'Won',
    activities: [
      ['Meeting', 1, 'Takim për planin e fushatës së pranverës.', 'Plani u miratua.'],
      ['Call', 9, 'Diskutim për buxhetin vjetor.', 'Klienti konfirmoi buxhetin.'],
    ],
    tasks: [
      ['Përgatit raportin mujor', 3, 'Medium', 'In Progress'],
      ['Dërgo faturën e projektit', -2, 'High', 'Pending'],
    ],
    project: ['Faqja e re e internetit', 'In Progress', 60],
  },
  {
    code: '0002', name: 'Example Technology SH.P.K.', sector: 'Teknologji', municipality: 'Prishtinë',
    status: 'Active Client', source: 'Website', employee: 2, lead: 'Won',
    activities: [['Email', 2, 'U dërguan propozimet për logon e re.', 'Në pritje të përgjigjes.']],
    tasks: [['Finalizo dizajnin e logos', 5, 'High', 'In Progress']],
    project: ['Identiteti vizual', 'In Progress', 30],
  },
  {
    code: '0003', name: 'Example Agriculture SH.P.K.', sector: 'Bujqësi', municipality: 'Ferizaj',
    status: 'Lead', source: 'Referral', employee: 1, lead: 'Negotiation',
    activities: [['Call', 0, 'Negocim i kushteve të kontratës.', 'Kërkuan ofertë të rishikuar.']],
    tasks: [['Dërgo ofertën e rishikuar', 1, 'High', 'Pending']],
  },
  {
    code: '0004', name: 'Shembull Market SH.P.K.', sector: 'Tregti', municipality: 'Prizren',
    status: 'Lead', source: 'Social Media', employee: 1, lead: 'New',
    activities: [],
    tasks: [['Telefono për takimin e parë', 2, 'Medium', 'Pending']],
  },
  {
    code: '0005', name: 'Shembull Dental SH.P.K.', sector: 'Shëndetësi', municipality: 'Pejë',
    status: 'Lead', source: 'Campaign', employee: 2, lead: 'Interested',
    activities: [['Meeting', 3, 'Prezantim i shërbimeve të marketingut.', 'Të interesuar për fushatë.']],
    tasks: [['Përgatit ofertën', -1, 'Medium', 'Pending']],
  },
  {
    code: '0006', name: 'Shembull Auto SH.P.K.', sector: 'Automobila', municipality: 'Gjilan',
    status: 'Lead', source: 'Direct Contact', employee: 2, lead: 'Contacted',
    activities: [['Call', 5, 'Kontakti i parë me pronarin.', 'Kërkoi më shumë informata.']],
    tasks: [],
  },
  {
    code: '0007', name: 'Shembull Hotel SH.P.K.', sector: 'Turizëm', municipality: 'Prizren',
    status: 'Prospect', source: 'Other', employee: null,
    activities: [],
    tasks: [],
  },
  {
    code: '0008', name: 'Shembull Print SH.P.K.', sector: 'Shtypshkrim', municipality: 'Mitrovicë',
    status: 'Prospect', source: 'Direct Contact', employee: 1,
    activities: [['Note', 6, 'Biznes i rekomanduar në panair.', null]],
    tasks: [],
  },
  {
    code: '0009', name: 'Shembull Tekstil SH.P.K.', sector: 'Tekstil', municipality: 'Gjakovë',
    status: 'Inactive', source: 'Website', employee: 1, lead: 'Lost',
    activities: [['Email', 20, 'Oferta u refuzua.', 'Zgjodhën ofertues tjetër.']],
    tasks: [['Arkivo dokumentacionin', -15, 'Low', 'Completed']],
  },
  {
    code: '0010', name: 'Shembull Gastro SH.P.K.', sector: 'Gastronomi', municipality: 'Prishtinë',
    status: 'Lead', source: 'Social Media', employee: 1, lead: 'Contacted',
    activities: [['Call', 4, 'Bisedë për promovim në rrjete sociale.', 'Takim i planifikuar.']],
    tasks: [],
  },
];

async function seed(transaction) {
  const first = await User.findOne({ where: { email: 'employee@urban.example' }, transaction });
  const abc = await Business.findOne({ where: { registrationNumber: 'DEMO-0001' }, transaction });
  if (!first || !abc) throw new Error('Create the demo accounts first.');

  const [second] = await User.findOrCreate({
    where: { email: 'employee2@urban.example' },
    defaults: {
      fullName: 'Era Demo',
      role: 'employee',
      password: await hashPassword(env.demoPassword),
    },
    transaction,
  });
  const employees = { 1: first.id, 2: second.id };

  for (const record of records) {
    const employeeId = employees[record.employee] ?? null;
    const business =
      record.code === '0001'
        ? abc
        : await Business.create(
            {
              name: record.name,
              registrationNumber: `DEMO-${record.code}`,
              sector: record.sector,
              municipality: record.municipality,
              email: `info@demo-${record.code}.example`,
              phone: `+383 00 000 ${record.code.slice(1)}`,
              status: record.status,
              source: record.source,
              assignedEmployeeId: employeeId,
            },
            { transaction }
          );
    const businessId = business.id;

    await Contact.create(
      { businessId, fullName: `Kontakt Demo ${Number(record.code)}`, position: 'Menaxher' },
      { transaction }
    );
    if (record.lead) {
      await Lead.create(
        { businessId, status: record.lead, assignedEmployeeId: employeeId },
        { transaction }
      );
    }
    for (const [type, daysAgo, description, outcome] of record.activities) {
      await Activity.create(
        { businessId, userId: employeeId, type, description, outcome, activityDate: inDays(-daysAgo) },
        { transaction }
      );
    }
    for (const [title, due, priority, status] of record.tasks) {
      await Task.create(
        {
          businessId,
          title,
          priority,
          status,
          dueDate: inDays(due),
          assignedUserId: employeeId,
          createdById: employeeId,
        },
        { transaction }
      );
    }
    if (record.project) {
      const [name, status, progress] = record.project;
      await Project.create(
        {
          businessId,
          name,
          status,
          progress,
          assignedEmployeeId: employeeId,
          startDate: dateInDays(-30),
          deadline: dateInDays(45),
        },
        { transaction }
      );
    }
  }
}

try {
  if (env.isProduction) throw new Error('Demo data must not be created in production.');
  if (!env.demoPassword) throw new Error('Set DEMO_PASSWORD in server/.env first.');

  if (await Business.count({ where: { registrationNumber: 'DEMO-0002' } })) {
    console.log('Demo data already exists.');
  } else {
    await sequelize.transaction(seed);
    console.log(`Created demo data for ${records.length} businesses.`);
  }
} catch (error) {
  console.error('Seeding failed:', error.message);
  process.exitCode = 1;
} finally {
  await sequelize.close();
}
