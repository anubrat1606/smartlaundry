import { prisma } from '../middleware/auth';

export async function sendSMS(phone: string, message: string, orderId?: string): Promise<boolean> {
  try {
    console.log(`[SMS Mock] Sending to ${phone}: ${message}`);

    await prisma.notificationLog.create({
      data: {
        orderId: orderId || 'UNKNOWN',
        phone,
        message,
        status: 'sent',
      },
    });

    return true;
  } catch (error) {
    console.error('Failed to send SMS:', error);
    await prisma.notificationLog.create({
      data: {
        orderId: orderId || 'UNKNOWN',
        phone,
        message,
        status: 'failed',
      },
    });
    return false;
  }
};
