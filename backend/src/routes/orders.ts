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

    // Create order with items
    const order = await prisma.order.create({
      data: {
        orderId,
        userId,
        isPriority: data.isPriority || false,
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

    const orders = await prisma.order.findMany({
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

    // If status is READY, generate QR code and update payment status
    if (status === 'READY') {
      const qrCodeData = generateUPIQRCode(order.totalCost, order.orderId);
      updateData.qrCodeData = qrCodeData;
      updateData.paymentStatus = 'QR_GENERATED';
    }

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

export default router;
