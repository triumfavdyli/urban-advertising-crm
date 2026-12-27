// Creates one demo account per role. Run with: npm run db:seed
// Safe to repeat: existing records are left exactly as they are.
import { env } from '../config/env.js';
import { sequelize } from '../config/database.js';
import { Business, ClientProfile, Partner, User } from '../models/index.js';
import { hashPassword } from '../utils/password.js';

try {
  if (env.isProduction) throw new Error('Demo accounts must not be created in production.');
  if (!env.demoPassword) throw new Error('Set DEMO_PASSWORD in server/.env first.');

  const password = await hashPassword(env.demoPassword);

  await sequelize.transaction(async (transaction) => {
    async function account(role, fullName, email) {
      const [user, created] = await User.findOrCreate({
        where: { email },
        defaults: { fullName, role, password },
        transaction,
      });
      console.log(`${created ? 'Created' : 'Exists '}  ${role.padEnd(8)}  ${email}`);
      return user;
    }

    await account('admin', 'Arta Demo', 'admin@urban.example');
    const employee = await account('employee', 'Blerim Demo', 'employee@urban.example');
    const client = await account('client', 'Drita Demo', 'client@urban.example');
    const partner = await account('partner', 'Ilir Demo', 'partner@urban.example');

    const [business] = await Business.findOrCreate({
      where: { registrationNumber: 'DEMO-0001' },
      defaults: {
        name: 'ABC Construction SH.P.K.',
        sector: 'Ndërtimtari',
        municipality: 'Prishtinë',
        address: 'Rruga Shembull 1',
        phone: '+383 00 000 001',
        email: 'info@abc-construction.example',
        businessSize: '10-49',
        status: 'Active Client',
        source: 'Partner',
        assignedEmployeeId: employee.id,
      },
      transaction,
    });
    await ClientProfile.findOrCreate({
      where: { userId: client.id },
      defaults: { businessId: business.id },
      transaction,
    });
    await Partner.findOrCreate({
      where: { userId: partner.id },
      defaults: { referralCode: 'URB-DEMO01', companyName: 'Partner Demo SH.P.K.' },
      transaction,
    });
  });
} catch (error) {
  console.error('Seeding failed:', error.message);
  process.exitCode = 1;
} finally {
  await sequelize.close();
}
