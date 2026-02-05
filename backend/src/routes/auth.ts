import { Router } from 'express';
import { prisma, generateToken } from '../middleware/auth';
import { z } from 'zod';
import bcrypt from 'bcryptjs';
import { syncUser } from '../services/firebase';

const router = Router();

const sendOTPSchema = z.object({
  phone: z.string().min(10).max(15),
});

const verifyOTPSchema = z.object({
  phone: z.string().min(10).max(15),
  otp: z.string().length(6),
});

router.post('/send-otp', async (req, res) => {
  try {
    const { phone } = sendOTPSchema.parse(req.body);

    const otp = '123456';
    const expiresAt = new Date(Date.now() + 10 * 60 * 1000);

    await prisma.oTP.deleteMany({ where: { phone } });
    await prisma.oTP.create({
      data: { phone, code: otp, expiresAt },
    });

    console.log(`OTP for ${phone}: ${otp}`);

    res.json({ message: 'OTP sent successfully' });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return res.status(400).json({ error: error.errors });
    }
    res.status(500).json({ error: 'Failed to send OTP' });
  }
});

router.post('/verify-otp', async (req, res) => {
  try {
    const { phone, otp } = verifyOTPSchema.parse(req.body);

    const validOTP = await prisma.oTP.findFirst({
      where: { phone, code: otp, used: false, expiresAt: { gt: new Date() } },
    });

    if (!validOTP) {
      return res.status(400).json({ error: 'Invalid or expired OTP' });
    }

    await prisma.oTP.update({ where: { id: validOTP.id }, data: { used: true } });

    let user = await prisma.user.findUnique({ where: { phone } });

    if (!user) {
      user = await prisma.user.create({
        data: { phone, role: 'STUDENT' },
      });
      // Sync new user to Firebase
      syncUser(user).catch(console.error);
    }

    const token = generateToken(user.id, user.role);

    res.json({
      token,
      user: {
        id: user.id,
        phone: user.phone,
        sapId: user.sapId,
        name: user.name,
        role: user.role,
      },
    });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return res.status(400).json({ error: error.errors });
    }
    res.status(500).json({ error: 'Failed to verify OTP' });
  }
});

// Admin login endpoint - only for ADMIN role
router.post('/admin/login', async (req, res) => {
  try {
    const { email, password } = req.body;

    const staff = await prisma.staff.findUnique({ where: { email } });

    if (!staff) {
      return res.status(401).json({ error: 'Invalid credentials' });
    }

    // Check if user has ADMIN role
    if (staff.role !== 'ADMIN') {
      return res.status(403).json({ error: 'Admin access required' });
    }

    const isValid = await bcrypt.compare(password, staff.password);
    if (!isValid) {
      return res.status(401).json({ error: 'Invalid credentials' });
    }

    const token = generateToken(staff.id, staff.role);

    res.json({
      token,
      user: {
        id: staff.id,
        name: staff.name,
        email: staff.email,
        role: staff.role,
      },
    });
  } catch (error) {
    res.status(500).json({ error: 'Login failed' });
  }
});

// Staff login endpoint - only for STAFF role
router.post('/staff/login', async (req, res) => {
  try {
    const { email, password } = req.body;

    const staff = await prisma.staff.findUnique({ where: { email } });

    if (!staff) {
      return res.status(401).json({ error: 'Invalid credentials' });
    }

    // Check if user has STAFF role
    if (staff.role !== 'STAFF') {
      return res.status(403).json({ error: 'Staff access required' });
    }

    const isValid = await bcrypt.compare(password, staff.password);
    if (!isValid) {
      return res.status(401).json({ error: 'Invalid credentials' });
    }

    const token = generateToken(staff.id, staff.role);

    res.json({
      token,
      user: {
        id: staff.id,
        name: staff.name,
        email: staff.email,
        role: staff.role,
      },
    });
  } catch (error) {
    res.status(500).json({ error: 'Login failed' });
  }
});

// Student login endpoint - SAP ID + password
router.post('/student/login', async (req, res) => {
  try {
    const { sapId, password } = req.body;

    if (!sapId || !password) {
      return res.status(400).json({ error: 'SAP ID and password are required' });
    }

    const user = await prisma.user.findUnique({ where: { sapId } });

    if (!user) {
      return res.status(401).json({ error: 'Invalid SAP ID or password' });
    }

    if (!user.password) {
      return res.status(401).json({ error: 'Password not set. Please contact admin.' });
    }

    const isValid = await bcrypt.compare(password, user.password);
    if (!isValid) {
      return res.status(401).json({ error: 'Invalid SAP ID or password' });
    }

    const token = generateToken(user.id, user.role);

    // Sync user to Firebase
    syncUser(user).catch(console.error);

    res.json({
      token,
      user: {
        id: user.id,
        sapId: user.sapId,
        name: user.name,
        phone: user.phone,
        role: user.role,
      },
    });
  } catch (error) {
    console.error('Student login error:', error);
    res.status(500).json({ error: 'Login failed' });
  }
});

export default router;
