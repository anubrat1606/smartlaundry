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
  console.log('Admin created:', admin.email);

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
  console.log('Staff created:', staff.email);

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
  console.log('Pricing created');

  // Create default merchant settings
  await prisma.systemSettings.upsert({
    where: { key: 'MERCHANT_UPI_ID' },
    update: {},
    create: { key: 'MERCHANT_UPI_ID', value: 'smartlaundry@upi' },
  });
  await prisma.systemSettings.upsert({
    where: { key: 'MERCHANT_NAME' },
    update: {},
    create: { key: 'MERCHANT_NAME', value: 'Smart Laundry' },
  });
  console.log('System settings created');

  // Create laundry hours
  const defaultHours = [
    { dayOfWeek: 0, openTime: '09:00', closeTime: '18:00', isClosed: true }, // Sunday
    { dayOfWeek: 1, openTime: '08:00', closeTime: '20:00', isClosed: false }, // Monday
    { dayOfWeek: 2, openTime: '08:00', closeTime: '20:00', isClosed: false }, // Tuesday
    { dayOfWeek: 3, openTime: '08:00', closeTime: '20:00', isClosed: false }, // Wednesday
    { dayOfWeek: 4, openTime: '08:00', closeTime: '20:00', isClosed: false }, // Thursday
    { dayOfWeek: 5, openTime: '08:00', closeTime: '20:00', isClosed: false }, // Friday
    { dayOfWeek: 6, openTime: '09:00', closeTime: '17:00', isClosed: false }, // Saturday
  ];

  for (const hours of defaultHours) {
    await prisma.laundryHours.upsert({
      where: { dayOfWeek: hours.dayOfWeek },
      update: {},
      create: hours,
    });
  }
  console.log('Laundry hours created');

  // Create demo student with password for SAP ID login
  const studentPassword = await bcrypt.hash('student123', 10);
  const student = await prisma.user.upsert({
    where: { phone: '+919876543212' },
    update: {
      password: studentPassword,
      sapId: '60004230055',
    },
    create: {
      phone: '+919876543212',
      password: studentPassword,
      sapId: '60004230055',
      rollNo: 'ROLL001',
      bedNumber: '101A',
      name: 'Rahul Sharma',
      upiId: 'rahul@upi',
      role: 'STUDENT',
    },
  });
  console.log('Demo student created:', student.phone);

  // Create a demo order with items
  const existingOrder = await prisma.order.findUnique({
    where: { orderId: 'LND001' },
  });

  if (!existingOrder) {
    const order = await prisma.order.create({
      data: {
        orderId: 'LND001',
        userId: student.id,
        isPriority: false,
        status: 'RECEIVED',
        paymentStatus: 'PENDING',
        totalCost: 46,
        estimatedCompletion: new Date(Date.now() + 24 * 60 * 60 * 1000),
        items: {
          create: [
            { serviceType: 'WASH', quantity: 2, unitPrice: 8, subtotal: 16 },
            { serviceType: 'IRON', quantity: 2, unitPrice: 7, subtotal: 14 },
            { serviceType: 'WASH_IRON', quantity: 1, unitPrice: 15, subtotal: 15 },
          ],
        },
      },
    });
    console.log('Demo order created:', order.orderId);
  }

  console.log('\\n=== Seed completed successfully! ===');
  console.log('Admin credentials: admin@laundry.com / admin123');
  console.log('Staff credentials: staff@laundry.com / staff123');
  console.log('Demo student phone: +919876543212');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
