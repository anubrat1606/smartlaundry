import { Router } from 'express';
import { prisma, authenticate, AuthRequest } from '../middleware/auth';

const router = Router();

router.get('/orders', authenticate, async (req: AuthRequest, res) => {
  try {
    if (req.userRole !== 'STAFF' && req.userRole !== 'ADMIN') {
      return res.status(403).json({ error: 'Unauthorized' });
    }

    const orders = await prisma.order.findMany({
      orderBy: { createdAt: 'desc' },
      include: { user: { select: { phone: true, name: true } } },
    });
    res.json(orders);
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch orders' });
  }
});

export default router;
