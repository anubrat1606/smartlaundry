import { Router } from 'express';
import { prisma, authenticate, AuthRequest } from '../middleware/auth';
import { z } from 'zod';
import { sendSMS } from '../services/sms';
import { syncOrder } from '../services/firebase';

const router = Router();

const orderItemSchema = z.object({
  serviceType: z.enum(['WASH', 'IRON', 'WASH_IRON', 'DRY_CLEAN_SMALL', 'DRY_CLEAN_LARGE']),
  quantity: z.number().min(1),
});

const createOrderSchema = z.object({
  items: z.array(orderItemSchema).min(1),
  isPriority: z.boolean().optional(),
});

// Helper function to generate UPI QR code data
function generateUPIQRCode(amount: number, orderId: string): string {
  const upiId = process.env.UPI_ID || 'merchant@upi';
  const merchantName = process.env.MERCHANT_NAME || 'Smart Laundry';

  return `upi://pay?pa=${upiId}&pn=${encodeURIComponent(merchantName)}&am=${amount}&cu=INR&tn=${encodeURIComponent(`Payment for Order ${orderId}`)}`;
}

// Helper function to check if laundry is currently open
async function isLaundryOpen(): Promise<boolean> {
  const now = new Date();
  const dayOfWeek = now.getDay(); // 0 = Sunday, 6 = Saturday
  const currentTime = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;

  const hours = await prisma.laundryHours.findUnique({
    where: { dayOfWeek },
  });

  // If no hours configured for this day, assume open (default behavior)
  if (!hours) return true;

  // If marked as closed, return false
  if (hours.isClosed) return false;

  // Check if current time is within open hours
  return currentTime >= hours.openTime && currentTime < hours.closeTime;
}

router.post('/', authenticate, async (req: AuthRequest, res) => {
  try {
    const data = createOrderSchema.parse(req.body);
    const userId = req.userId!;

    // Verify user exists in database
    const user = await prisma.user.findUnique({ where: { id: userId } });
    if (!user) {
      console.error(`Order creation failed: User ${userId} not found in database`);
      return res.status(401).json({ error: 'User session invalid. Please log in again.' });
    }

    const pricing = await prisma.pricing.findFirst();
    if (!pricing) {
      return res.status(500).json({ error: 'Pricing not configured' });
    }

    // Calculate total cost from all items
    let totalCost = 0;
    const orderItems = data.items.map(item => {
      let unitPrice = 0;
      switch (item.serviceType) {
        case 'WASH': unitPrice = pricing.wash; break;
        case 'IRON': unitPrice = pricing.iron; break;
        case 'WASH_IRON': unitPrice = pricing.washIron; break;
        case 'DRY_CLEAN_SMALL': unitPrice = pricing.dryCleanSmall; break;
        case 'DRY_CLEAN_LARGE': unitPrice = pricing.dryCleanLarge; break;
      }
      const subtotal = unitPrice * item.quantity;
      totalCost += subtotal;

      return {
        serviceType: item.serviceType,
        quantity: item.quantity,
        unitPrice,
        subtotal,
      };
    });

    // Add priority charge if applicable
    if (data.isPriority) {
      totalCost += pricing.priorityExtra;
    }

    const estimatedHours = data.isPriority ? pricing.estimatedHours / 2 : pricing.estimatedHours;
    const estimatedCompletion = new Date(Date.now() + estimatedHours * 60 * 60 * 1000);

    const orderCount = await prisma.order.count();
    const orderId = `LND${String(orderCount + 1).padStart(3, '0')}`;

    // All orders start as PENDING_ACCEPTANCE - staff must accept before processing
    const initialStatus = 'PENDING_ACCEPTANCE';

    // Create order with items
    const order = await prisma.order.create({
      data: {
        orderId,
        userId,
        isPriority: data.isPriority || false,
        status: initialStatus,
        totalCost,
        estimatedCompletion,
        items: {
          create: orderItems,
        },
      },
      include: {
        items: true,
        user: {
          select: {
            phone: true,
            name: true,
            sapId: true,
            rollNo: true,
            bedNumber: true,
          },
        },
      },
    });

    // Sync to Firebase Realtime Database
    syncOrder(order).catch(console.error);

    res.status(201).json(order);
  } catch (error) {
    if (error instanceof z.ZodError) {
      return res.status(400).json({ error: error.errors });
    }
    console.error('Order creation error:', error);
    res.status(500).json({ error: 'Failed to create order' });
  }
});

router.get('/my-orders', authenticate, async (req: AuthRequest, res) => {
  try {
    const userId = req.userId!;
    const orders = await prisma.order.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
      include: {
        items: true,
        user: { select: { phone: true, name: true, bedNumber: true } },
      },
    });
    res.json(orders);
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch orders' });
  }
});

router.get('/staff', authenticate, async (req: AuthRequest, res) => {
  try {
    if (req.userRole !== 'STAFF' && req.userRole !== 'ADMIN') {
      return res.status(403).json({ error: 'Unauthorized' });
    }

    // Support date filtering via query param ?date=YYYY-MM-DD
    const dateParam = req.query.date as string | undefined;
    let dateFilter = {};

    if (dateParam) {
      const filterDate = new Date(dateParam);
      const nextDay = new Date(filterDate);
      nextDay.setDate(nextDay.getDate() + 1);

      dateFilter = {
        createdAt: {
          gte: filterDate,
          lt: nextDay,
        },
      };
    }

    const orders = await prisma.order.findMany({
      where: dateFilter,
      orderBy: { createdAt: 'desc' },
      include: {
        items: true,
        user: {
          select: {
            phone: true,
            name: true,
            sapId: true,
            rollNo: true,
            bedNumber: true,
          },
        },
      },
    });
    res.json(orders);
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch orders' });
  }
});

router.patch('/:id/status', authenticate, async (req: AuthRequest, res) => {
  try {
    const { status } = req.body;
    const orderId = req.params.id;

    console.log(`Status update request: orderId=${orderId}, status=${status}, userRole=${req.userRole}, userId=${req.userId}`);

    if (req.userRole !== 'STAFF' && req.userRole !== 'ADMIN') {
      console.log(`Authorization failed: role ${req.userRole} not in [STAFF, ADMIN]`);
      return res.status(403).json({ error: 'Unauthorized' });
    }

    const order = await prisma.order.findUnique({
      where: { id: orderId },
      include: { user: true },
    });

    if (!order) {
      return res.status(404).json({ error: 'Order not found' });
    }

    // Update order status
    const updateData: any = { status };

    // If status is READY, just update - no more QR generation needed
    // Payment will be initiated by student through direct payment flow

    const updatedOrder = await prisma.order.update({
      where: { id: orderId },
      data: updateData,
      include: {
        items: true,
        user: {
          select: {
            phone: true,
            name: true,
            sapId: true,
            rollNo: true,
            bedNumber: true,
          },
        },
      },
    });

    // Send SMS notification when ready
    if (status === 'READY') {
      await sendSMS(
        order.user.phone,
        `Your laundry order #${order.orderId} is ready for pickup. Total: ₹${order.totalCost}`,
        order.orderId
      );
    }

    // Sync updated order to Firebase
    syncOrder(updatedOrder).catch(console.error);

    res.json(updatedOrder);
  } catch (error) {
    console.error('Status update error:', error);
    res.status(500).json({ error: 'Failed to update order status' });
  }
});

// Update payment status
router.patch('/:id/payment', authenticate, async (req: AuthRequest, res) => {
  try {
    const { paymentMethod, paymentStatus } = req.body;
    const orderId = req.params.id;

    if (req.userRole !== 'STAFF' && req.userRole !== 'ADMIN') {
      return res.status(403).json({ error: 'Unauthorized' });
    }

    const order = await prisma.order.findUnique({
      where: { id: orderId },
    });

    if (!order) {
      return res.status(404).json({ error: 'Order not found' });
    }

    const updatedOrder = await prisma.order.update({
      where: { id: orderId },
      data: {
        paymentStatus: paymentStatus || (paymentMethod === 'CASH' ? 'CASH_PAID' : 'ONLINE_PAID'),
        paymentMethod,
      },
      include: { items: true },
    });

    // Sync payment update to Firebase
    syncOrder(updatedOrder).catch(console.error);

    res.json(updatedOrder);
  } catch (error) {
    console.error('Payment update error:', error);
    res.status(500).json({ error: 'Failed to update payment status' });
  }
});

// Get laundry status (open/closed) - public endpoint
router.get('/laundry-status', async (req, res) => {
  try {
    const open = await isLaundryOpen();
    const now = new Date();
    const dayOfWeek = now.getDay();

    const hours = await prisma.laundryHours.findUnique({
      where: { dayOfWeek },
    });

    res.json({
      isOpen: open,
      hours: hours || null,
      currentDay: dayOfWeek,
      serverTime: now.toISOString(),
    });
  } catch (error) {
    res.status(500).json({ error: 'Failed to check laundry status' });
  }
});

// Update laundry hours (admin only)
router.put('/laundry-hours', authenticate, async (req: AuthRequest, res) => {
  try {
    if (req.userRole !== 'ADMIN') {
      return res.status(403).json({ error: 'Admin access required' });
    }

    const { dayOfWeek, openTime, closeTime, isClosed } = req.body;

    if (dayOfWeek < 0 || dayOfWeek > 6) {
      return res.status(400).json({ error: 'dayOfWeek must be 0-6' });
    }

    const hours = await prisma.laundryHours.upsert({
      where: { dayOfWeek },
      update: { openTime, closeTime, isClosed },
      create: { dayOfWeek, openTime, closeTime, isClosed },
    });

    res.json(hours);
  } catch (error) {
    res.status(500).json({ error: 'Failed to update laundry hours' });
  }
});

// Accept a pending order (staff only)
router.patch('/:id/accept', authenticate, async (req: AuthRequest, res) => {
  try {
    if (req.userRole !== 'STAFF' && req.userRole !== 'ADMIN') {
      return res.status(403).json({ error: 'Unauthorized' });
    }

    const orderId = req.params.id;
    const order = await prisma.order.findUnique({
      where: { id: orderId },
    });

    if (!order) {
      return res.status(404).json({ error: 'Order not found' });
    }

    if (order.status !== 'PENDING_ACCEPTANCE') {
      return res.status(400).json({ error: 'Order is not pending acceptance' });
    }

    const updatedOrder = await prisma.order.update({
      where: { id: orderId },
      data: { status: 'RECEIVED' },
      include: {
        items: true,
        user: {
          select: {
            phone: true,
            name: true,
            sapId: true,
            rollNo: true,
            bedNumber: true,
          },
        },
      },
    });

    // Sync to Firebase
    syncOrder(updatedOrder).catch(console.error);

    res.json(updatedOrder);
  } catch (error) {
    console.error('Accept order error:', error);
    res.status(500).json({ error: 'Failed to accept order' });
  }
});

// Initiate payment - student initiates payment for a READY order
router.post('/:id/initiate-payment', authenticate, async (req: AuthRequest, res) => {
  try {
    const orderId = req.params.id;
    const userId = req.userId!;

    // Verify the order belongs to this user and is ready for payment
    const order = await prisma.order.findFirst({
      where: {
        id: orderId,
        userId,
        status: 'READY',
        paymentStatus: 'PENDING'
      },
      include: { user: true },
    });

    if (!order) {
      return res.status(404).json({ error: 'Order not found or not ready for payment' });
    }

    // Check if user has UPI ID set
    if (!order.user.upiId) {
      return res.status(400).json({ error: 'Please set up your UPI ID in your profile first' });
    }

    // Update payment status to PAYMENT_INITIATED
    const updatedOrder = await prisma.order.update({
      where: { id: orderId },
      data: { paymentStatus: 'PAYMENT_INITIATED' },
      include: {
        items: true,
        user: {
          select: {
            phone: true,
            name: true,
            upiId: true,
          },
        },
      },
    });

    // Sync to Firebase
    syncOrder(updatedOrder).catch(console.error);

    // Fetch merchant UPI from database settings
    const upiSetting = await prisma.systemSettings.findUnique({
      where: { key: 'MERCHANT_UPI_ID' },
    });
    const nameSetting = await prisma.systemSettings.findUnique({
      where: { key: 'MERCHANT_NAME' },
    });

    // Return payment details for the student to complete payment
    res.json({
      order: updatedOrder,
      paymentDetails: {
        amount: order.totalCost,
        merchantUpiId: upiSetting?.value || 'smartlaundry@upi',
        merchantName: nameSetting?.value || 'Smart Laundry',
        orderId: order.orderId,
      },
    });
  } catch (error) {
    console.error('Payment initiation error:', error);
    res.status(500).json({ error: 'Failed to initiate payment' });
  }
});

// Confirm payment - student confirms they have made the payment
router.post('/:id/confirm-payment', authenticate, async (req: AuthRequest, res) => {
  try {
    const orderId = req.params.id;
    const userId = req.userId!;
    const { transactionId } = req.body;

    // Verify the order belongs to this user and payment was initiated
    const order = await prisma.order.findFirst({
      where: {
        id: orderId,
        userId,
        paymentStatus: 'PAYMENT_INITIATED'
      },
    });

    if (!order) {
      return res.status(404).json({ error: 'Order not found or payment not initiated' });
    }

    // Update payment status to PAYMENT_CONFIRMED (staff will verify and mark as ONLINE_PAID)
    const updatedOrder = await prisma.order.update({
      where: { id: orderId },
      data: {
        paymentStatus: 'PAYMENT_CONFIRMED',
        // Store transaction ID in qrCodeData field for now (repurposing the field)
        qrCodeData: transactionId || null,
      },
      include: {
        items: true,
        user: {
          select: {
            phone: true,
            name: true,
          },
        },
      },
    });

    // Sync to Firebase
    syncOrder(updatedOrder).catch(console.error);

    res.json({
      message: 'Payment confirmation received. Staff will verify and complete your order.',
      order: updatedOrder,
    });
  } catch (error) {
    console.error('Payment confirmation error:', error);
    res.status(500).json({ error: 'Failed to confirm payment' });
  }
});

export default router;
