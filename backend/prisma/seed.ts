import { PrismaClient } from '@prisma/client';
import * as bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

async function main() {
  console.log('Starting seed...');

  // Create admin staff
  const adminPassword = await bcrypt.hash('admin123', 10);
  const admin = await prisma.staff.upsert({
    where: { email: 'admin@laundry.com' },
    update: {},
    create: {
      name: 'Admin User',
      email: 'admin@laundry.com',
      phone: '+919876543210',
      password: adminPassword,
      role: 'ADMIN',
    },
  });

  // Create staff member
  const staffPassword = await bcrypt.hash('staff123', 10);
  const staff = await prisma.staff.upsert({
    where: { email: 'staff@laundry.com' },
    update: {},
    create: {
      name: 'Staff Member',
      email: 'staff@laundry.com',
      phone: '+919876543211',
      password: staffPassword,
      role: 'STAFF',
    },
  });

  // Create pricing
  const pricing = await prisma.pricing.upsert({
    where: { id: 'default' },
    update: {},
    create: {
      id: 'default',
      wash: 8,
      iron: 7,
      washIron: 15,
      dryCleanSmall: 50,
      dryCleanLarge: 100,
      priorityExtra: 20,
      estimatedHours: 24,
    },
  });

  // Create demo student users
  const student1 = await prisma.user.upsert({
    where: { phone: '+919876543212' },
    update: {},
    create: {
      phone: '+919876543212',
      sapId: 'SAP001',
      name: 'Rahul Sharma',
      role: 'STUDENT',
    },
  });

  const student2 = await prisma.user.upsert({
    where: { phone: '+919876543213' },
    update: {},
    create: {
      phone: '+919876543213',
      sapId: 'SAP002',
      name: 'Priya Patel',
      role: 'STUDENT',
    },
  });

  // Create demo orders
  const now = new Date();
  const yesterday = new Date(now.getTime() - 24 * 60 * 60 * 1000);
  const twoDaysAgo = new Date(now.getTime() - 48 * 60 * 60 * 1000);

  await prisma.order.createMany({
    data: [
      {
        orderId: 'LND001',
        userId: student1.id,
        hostel: 'Hostel A',
        roomNumber: '101',
        clothesCount: 5,
        serviceType: 'WASH_IRON',
        isPriority: false,
        status: 'READY',
        totalCost: 75,
        estimatedCompletion: yesterday,
        createdAt: twoDaysAgo,
      },
      {
        orderId: 'LND002',
        userId: student1.id,
        hostel: 'Hostel A',
        roomNumber: '101',
        clothesCount: 3,
        serviceType: 'WASH',
        isPriority: true,
        status: 'WASHING',
        totalCost: 44,
        estimatedCompletion: now,
        createdAt: yesterday,
      },
      {
        orderId: 'LND003',
        userId: student2.id,
        hostel: 'Hostel B',
        roomNumber: '205',
        clothesCount: 2,
        serviceType: 'DRY_CLEAN_SMALL',
        isPriority: false,
        status: 'RECEIVED',
        totalCost: 100,
        estimatedCompletion: now,
        createdAt: now,
      },
      {
        orderId: 'LND004',
        userId: student2.id,
        hostel: 'Hostel B',
        roomNumber: '205',
        clothesCount: 10,
        serviceType: 'WASH_IRON',
        isPriority: false,
        status: 'COLLECTED',
        totalCost: 150,
        estimatedCompletion: twoDaysAgo,
        createdAt: twoDaysAgo,
      },
    ],
  });

  console.log('Seed completed successfully!');
  console.log('Admin credentials: admin@laundry.com / admin123');
  console.log('Staff credentials: staff@laundry.com / staff123');
  console.log('Demo student phone: +919876543212 (OTP: 123456)');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
