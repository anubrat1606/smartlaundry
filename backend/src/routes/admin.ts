import { Router } from 'express';
import { prisma, authenticate, AuthRequest } from '../middleware/auth';
import { syncPricing } from '../services/firebase';

const router = Router();

router.get('/analytics', authenticate, async (req: AuthRequest, res) => {
  try {
    if (req.userRole !== 'ADMIN') {
      return res.status(403).json({ error: 'Unauthorized' });
    }

    const orders = await prisma.order.findMany({
      include: { items: true },
    });

    // Total revenue from collected orders
    const collectedOrders = orders.filter(o => o.status === 'COLLECTED');
    const totalRevenue = collectedOrders.reduce((sum, o) => sum + o.totalCost, 0);

    // Payment method breakdown
    const onlineRevenue = collectedOrders
      .filter(o => o.paymentStatus === 'ONLINE_PAID')
      .reduce((sum, o) => sum + o.totalCost, 0);
    const cashRevenue = collectedOrders
      .filter(o => o.paymentStatus === 'CASH_PAID')
      .reduce((sum, o) => sum + o.totalCost, 0);

    // Daily orders and revenue for last 7 days
    const dailyOrders = [];
    const dailyRevenue = [];
    for (let i = 6; i >= 0; i--) {
      const date = new Date();
      date.setDate(date.getDate() - i);
      const dateStr = date.toISOString().split('T')[0];

      const dayOrders = orders.filter(o =>
        o.createdAt.toISOString().split('T')[0] === dateStr
      );
      const dayCollected = dayOrders.filter(o => o.status === 'COLLECTED');

      dailyOrders.push({ date: dateStr, count: dayOrders.length });
      dailyRevenue.push({
        date: dateStr,
        total: dayCollected.reduce((sum, o) => sum + o.totalCost, 0),
        online: dayCollected.filter(o => o.paymentStatus === 'ONLINE_PAID').reduce((sum, o) => sum + o.totalCost, 0),
        cash: dayCollected.filter(o => o.paymentStatus === 'CASH_PAID').reduce((sum, o) => sum + o.totalCost, 0),
      });
    }

    // Count services from order items
    const allItems = orders.flatMap(o => o.items);
    const serviceBreakdown = [
      { name: 'Wash Only', value: allItems.filter(i => i.serviceType === 'WASH').length },
      { name: 'Iron Only', value: allItems.filter(i => i.serviceType === 'IRON').length },
      { name: 'Wash + Iron', value: allItems.filter(i => i.serviceType === 'WASH_IRON').length },
      { name: 'Dry Clean Small', value: allItems.filter(i => i.serviceType === 'DRY_CLEAN_SMALL').length },
      { name: 'Dry Clean Large', value: allItems.filter(i => i.serviceType === 'DRY_CLEAN_LARGE').length },
    ];

    res.json({
      totalRevenue,
      onlineRevenue,
      cashRevenue,
      dailyOrders,
      dailyRevenue,
      serviceBreakdown,
    });
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch analytics' });
  }
});

router.get('/staff', authenticate, async (req: AuthRequest, res) => {
  try {
    if (req.userRole !== 'ADMIN') {
      return res.status(403).json({ error: 'Unauthorized' });
    }

    const staff = await prisma.staff.findMany({
      select: { id: true, name: true, email: true, phone: true, createdAt: true },
    });
    res.json(staff);
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch staff' });
  }
});

router.get('/pricing', authenticate, async (req: AuthRequest, res) => {
  try {
    if (req.userRole !== 'ADMIN') {
      return res.status(403).json({ error: 'Unauthorized' });
    }

    const pricing = await prisma.pricing.findFirst();
    res.json(pricing);
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch pricing' });
  }
});

router.post('/pricing', authenticate, async (req: AuthRequest, res) => {
  try {
    if (req.userRole !== 'ADMIN') {
      return res.status(403).json({ error: 'Unauthorized' });
    }

    const pricing = await prisma.pricing.upsert({
      where: { id: 'default' },
      update: req.body,
      create: { id: 'default', ...req.body },
    });

    // Sync pricing to Firebase
    syncPricing(pricing).catch(console.error);

    res.json(pricing);
  } catch (error) {
    res.status(500).json({ error: 'Failed to update pricing' });
  }
});

router.get('/export', authenticate, async (req: AuthRequest, res) => {
  try {
    if (req.userRole !== 'ADMIN') {
      return res.status(403).json({ error: 'Unauthorized' });
    }

    const orders = await prisma.order.findMany({
      include: {
        user: { select: { phone: true, name: true, bedNumber: true } },
        items: true,
      },
    });

    const csv = [
      'Order ID,Student Name,Phone,Bed Number,Services,Status,Cost,Created',
      ...orders.map(o => {
        const services = o.items.map(i => `${i.serviceType}(${i.quantity})`).join('; ');
        return `${o.orderId},${o.user.name || 'N/A'},${o.user.phone},${o.user.bedNumber || 'N/A'},${services},${o.status},${o.totalCost},${o.createdAt}`;
      }),
    ].join('\n');

    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', 'attachment; filename=laundry-report.csv');
    res.send(csv);
  } catch (error) {
    res.status(500).json({ error: 'Failed to export report' });
  }
});

export default router;
