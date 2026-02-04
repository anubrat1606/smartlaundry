import { Router } from 'express';
import { prisma, authenticate, AuthRequest } from '../middleware/auth';
import { z } from 'zod';

const router = Router();

// Default settings
const DEFAULT_SETTINGS = {
    MERCHANT_UPI_ID: 'smartlaundry@upi',
    MERCHANT_NAME: 'Smart Laundry',
};

// Get merchant UPI details (public endpoint for payment flow)
router.get('/merchant-upi', async (req, res) => {
    try {
        const upiSetting = await prisma.systemSettings.findUnique({
            where: { key: 'MERCHANT_UPI_ID' },
        });
        const nameSetting = await prisma.systemSettings.findUnique({
            where: { key: 'MERCHANT_NAME' },
        });

        res.json({
            merchantUpiId: upiSetting?.value || DEFAULT_SETTINGS.MERCHANT_UPI_ID,
            merchantName: nameSetting?.value || DEFAULT_SETTINGS.MERCHANT_NAME,
        });
    } catch (error) {
        console.error('Failed to fetch merchant UPI:', error);
        res.status(500).json({ error: 'Failed to fetch merchant details' });
    }
});

// Update merchant UPI (admin only)
const updateMerchantUpiSchema = z.object({
    merchantUpiId: z.string().regex(/^[a-zA-Z0-9._-]+@[a-zA-Z0-9]+$/, 'Invalid UPI ID format'),
    merchantName: z.string().min(1).optional(),
});

router.patch('/merchant-upi', authenticate, async (req: AuthRequest, res) => {
    try {
        if (req.userRole !== 'ADMIN') {
            return res.status(403).json({ error: 'Admin access required' });
        }

        const data = updateMerchantUpiSchema.parse(req.body);

        // Upsert merchant UPI ID
        await prisma.systemSettings.upsert({
            where: { key: 'MERCHANT_UPI_ID' },
            update: { value: data.merchantUpiId },
            create: { key: 'MERCHANT_UPI_ID', value: data.merchantUpiId },
        });

        // Upsert merchant name if provided
        if (data.merchantName) {
            await prisma.systemSettings.upsert({
                where: { key: 'MERCHANT_NAME' },
                update: { value: data.merchantName },
                create: { key: 'MERCHANT_NAME', value: data.merchantName },
            });
        }

        res.json({
            message: 'Merchant UPI updated successfully',
            merchantUpiId: data.merchantUpiId,
            merchantName: data.merchantName,
        });
    } catch (error) {
        if (error instanceof z.ZodError) {
            return res.status(400).json({ error: error.errors[0].message });
        }
        console.error('Failed to update merchant UPI:', error);
        res.status(500).json({ error: 'Failed to update merchant details' });
    }
});

// Get all settings (admin only)
router.get('/', authenticate, async (req: AuthRequest, res) => {
    try {
        if (req.userRole !== 'ADMIN') {
            return res.status(403).json({ error: 'Admin access required' });
        }

        const settings = await prisma.systemSettings.findMany();

        // Convert to key-value object
        const settingsObj: Record<string, string> = {};
        for (const setting of settings) {
            settingsObj[setting.key] = setting.value;
        }

        // Add defaults for missing settings
        for (const [key, value] of Object.entries(DEFAULT_SETTINGS)) {
            if (!settingsObj[key]) {
                settingsObj[key] = value;
            }
        }

        res.json(settingsObj);
    } catch (error) {
        console.error('Failed to fetch settings:', error);
        res.status(500).json({ error: 'Failed to fetch settings' });
    }
});

// Validate UPI ID format
const validateUpiSchema = z.object({
    upiId: z.string(),
});

router.post('/validate-upi', async (req, res) => {
    try {
        const { upiId } = validateUpiSchema.parse(req.body);

        // UPI ID format regex
        const upiRegex = /^[a-zA-Z0-9._-]+@[a-zA-Z0-9]+$/;
        const isValid = upiRegex.test(upiId);

        // Common valid UPI handles
        const validHandles = ['upi', 'paytm', 'ybl', 'ibl', 'axl', 'sbi', 'oksbi', 'okaxis', 'okhdfcbank', 'okicici', 'apl', 'fbl'];
        const handle = upiId.split('@')[1]?.toLowerCase();
        const isKnownHandle = handle ? validHandles.some(h => handle.includes(h)) : false;

        res.json({
            isValid,
            isKnownHandle,
            message: isValid
                ? (isKnownHandle ? 'Valid UPI ID' : 'UPI format valid, but handle not recognized. Please verify.')
                : 'Invalid UPI ID format. Expected format: name@provider',
        });
    } catch (error) {
        if (error instanceof z.ZodError) {
            return res.status(400).json({ error: 'UPI ID is required' });
        }
        res.status(500).json({ error: 'Validation failed' });
    }
});

export default router;
