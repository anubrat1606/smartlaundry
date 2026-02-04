import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import dotenv from 'dotenv';
import authRoutes from './routes/auth';
import orderRoutes from './routes/orders';
import adminRoutes from './routes/admin';
import staffRoutes from './routes/staff';
import profileRoutes from './routes/profile';
import settingsRoutes from './routes/settings';

dotenv.config();

const app = express();
// macOS ControlCenter often binds to 5000; use 5050 as a safer default
const PORT = process.env.PORT || 5050;

const allowedOrigins = [
  process.env.FRONTEND_URL || 'http://localhost:3000',
  'http://127.0.0.1:54378', // browser preview proxy
];

app.use(helmet());
app.use(cors({
  origin: process.env.NODE_ENV === 'production'
    ? (origin, callback) => {
      if (!origin || allowedOrigins.includes(origin)) {
        return callback(null, true);
      }
      return callback(new Error('CORS not allowed'), false);
    }
    : true, // allow all origins in dev to simplify local testing
  credentials: true,
}));
app.use(express.json());

app.use('/api/auth', authRoutes);
app.use('/api/profile', profileRoutes);
app.use('/api/orders', orderRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/staff', staffRoutes);
app.use('/api/settings', settingsRoutes);

app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', message: 'Smart Laundry API is running' });
});

app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});
