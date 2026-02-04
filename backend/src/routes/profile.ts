import { Router } from 'express';
import { prisma, authenticate, AuthRequest } from '../middleware/auth';
import { z } from 'zod';

const router = Router();

const updateProfileSchema = z.object({
    sapId: z.string().optional(),
    rollNo: z.string().optional(),
    name: z.string().optional(),
    bedNumber: z.string().optional(),
    upiId: z.string().optional(),
});

// Get current user profile
router.get('/', authenticate, async (req: AuthRequest, res) => {
    try {
        const userId = req.userId!;
        const user = await prisma.user.findUnique({
            where: { id: userId },
            select: {
                id: true,
                phone: true,
                sapId: true,
                rollNo: true,
                bedNumber: true,
                name: true,
                upiId: true,
                role: true,
                createdAt: true,
            },
        });

        if (!user) {
            return res.status(404).json({ error: 'User not found' });
        }

        res.json(user);
    } catch (error) {
        res.status(500).json({ error: 'Failed to fetch profile' });
    }
});

// Update user profile
router.patch('/', authenticate, async (req: AuthRequest, res) => {
    try {
        const userId = req.userId!;
        const data = updateProfileSchema.parse(req.body);

        const updatedUser = await prisma.user.update({
            where: { id: userId },
            data,
            select: {
                id: true,
                phone: true,
                sapId: true,
                rollNo: true,
                bedNumber: true,
                name: true,
                upiId: true,
                role: true,
            },
        });

        res.json(updatedUser);
    } catch (error) {
        if (error instanceof z.ZodError) {
            return res.status(400).json({ error: error.errors });
        }
        res.status(500).json({ error: 'Failed to update profile' });
    }
});

export default router;
