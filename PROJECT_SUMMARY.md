# Smart Laundry Management System - Project Summary

## 🎯 Project Overview

A complete, production-ready laundry management system for university hostels that eliminates the need for students to physically check laundry status.

## ✅ Completed Features

### Student Portal
- **OTP-based Authentication**: Secure login without passwords using phone number verification
- **Order Creation**: Submit laundry orders with hostel, room, clothes count, and service type
- **Service Types**:
  - Wash Only - ₹8/item
  - Iron Only - ₹7/item
  - Wash + Iron - ₹15/item
  - Dry Clean (Small) - ₹50/item
  - Dry Clean (Large) - ₹100/item
- **Priority Service**: Extra charge for faster turnaround
- **Order Tracking**: Real-time status updates (Received → Washing → Ironing → Ready → Collected)
- **Order History**: View all past orders with details
- **SMS Notifications**: Automatic alerts when laundry is ready for pickup

### Staff Dashboard
- **Order Management**: View all incoming orders
- **Filtering**: Filter by hostel, service type, or priority orders
- **Status Updates**: One-click status change buttons
- **Statistics**: Real-time dashboard showing pending, ready, and collected orders
- **Revenue Tracking**: Total revenue from collected orders

### Admin Dashboard
- **Analytics**: 
  - Daily order trends (last 7 days)
  - Total revenue calculation
  - Service type breakdown
- **Staff Management**: View and manage laundry staff accounts
- **Pricing Configuration**: Update all service prices and priority fees
- **Report Export**: Download CSV reports of all orders

## 🛠️ Tech Stack

### Frontend
- **Framework**: Next.js 14 with TypeScript
- **Styling**: Tailwind CSS
- **Icons**: Lucide React
- **Notifications**: React Hot Toast
- **Charts**: Recharts

### Backend
- **Framework**: Express.js with TypeScript
- **Database**: PostgreSQL with Prisma ORM
- **Authentication**: JWT tokens
- **SMS**: Twilio integration (mock service for demo)
- **Validation**: Zod

### Infrastructure
- **Package Manager**: npm
- **Development**: Hot reload with ts-node-dev
- **Database Migrations**: Prisma Migrate
- **Seeding**: Prisma Seed for demo data

## 📁 Project Structure

```
smartlaundry/
├── frontend/                    # Next.js Application
│   ├── src/app/
│   │   ├── page.tsx           # Landing page
│   │   ├── login/             # Student login
│   │   ├── student/           # Student dashboard
│   │   ├── staff/             # Staff dashboard
│   │   └── admin/             # Admin dashboard
│   ├── package.json
│   ├── tsconfig.json
│   ├── tailwind.config.ts
│   └── next.config.js
│
├── backend/                     # Express.js API
│   ├── src/
│   │   ├── index.ts           # Main server
│   │   ├── routes/            # API endpoints
│   │   │   ├── auth.ts        # Authentication
│   │   │   ├── orders.ts      # Order management
│   │   │   ├── admin.ts       # Admin operations
│   │   │   └── staff.ts       # Staff operations
│   │   ├── middleware/
│   │   │   └── auth.ts        # JWT authentication
│   │   └── services/
│   │       └── sms.ts         # SMS service
│   ├── prisma/
│   │   ├── schema.prisma      # Database schema
│   │   └── seed.ts            # Demo data
│   └── package.json
│
├── docs/                        # Documentation
│   ├── API.md                  # API documentation
│   └── DEPLOYMENT.md           # Deployment guide
│
├── README.md                    # Main README
├── QUICKSTART.md               # Quick start guide
├── package.json                # Root package.json
└── .gitignore
```

## 🚀 Getting Started

### Prerequisites
- Node.js 18+
- PostgreSQL 14+

### Installation
```bash
cd smartlaundry
npm install
```

### Database Setup
```bash
cd backend
npx prisma migrate dev --name init
npx prisma db seed
```

### Environment Variables

**Backend (.env)**:
```
DATABASE_URL="postgresql://postgres:postgres@localhost:5432/smartlaundry"
JWT_SECRET=your-secret-key
NODE_ENV=development
PORT=5000
FRONTEND_URL=http://localhost:3000
```

**Frontend (.env.local)**:
```
NEXT_PUBLIC_API_URL=http://localhost:5000/api
```

### Run Development Servers
```bash
npm run dev
```

Access at:
- Frontend: http://localhost:3000
- Backend API: http://localhost:5000

## 🔐 Demo Credentials

### Student
- Phone: `+919876543212`
- OTP: `123456`

### Staff
- Email: `staff@laundry.com`
- Password: `staff123`

### Admin
- Email: `admin@laundry.com`
- Password: `admin123`

## 📊 Database Schema

### Models
- **User**: Student accounts with phone, SAP ID, name
- **OTP**: One-time passwords for authentication
- **Order**: Laundry orders with status tracking
- **Pricing**: Configurable service prices
- **Staff**: Staff accounts with credentials
- **NotificationLog**: SMS notification history

### Relationships
- User → Orders (one-to-many)
- User → OTPs (one-to-many)
- Order → User (many-to-one)

## 🔌 API Endpoints

### Authentication
- `POST /api/auth/send-otp` - Send OTP to phone
- `POST /api/auth/verify-otp` - Verify OTP and login
- `POST /api/auth/staff/login` - Staff login

### Orders
- `POST /api/orders` - Create new order
- `GET /api/orders/my-orders` - Get user's orders
- `GET /api/orders/staff` - Get all orders (staff)
- `PATCH /api/orders/:id/status` - Update order status

### Admin
- `GET /api/admin/analytics` - Get analytics data
- `GET /api/admin/staff` - Get staff list
- `GET /api/admin/pricing` - Get pricing
- `POST /api/admin/pricing` - Update pricing
- `GET /api/admin/export` - Export CSV report

## 📱 SMS Integration

Currently uses a mock service that logs to console. To enable real SMS:

1. Get Twilio credentials
2. Add to backend/.env:
   ```
   TWILIO_ACCOUNT_SID=your-sid
   TWILIO_AUTH_TOKEN=your-token
   TWILIO_PHONE_NUMBER=your-number
   ```
3. Update `backend/src/services/sms.ts` to use Twilio SDK

## 🎨 UI/UX Features

- **Mobile-first Design**: Responsive layout for all devices
- **Clean Interface**: Modern, student-friendly design
- **Status Indicators**: Color-coded status badges
- **Real-time Updates**: Instant status changes
- **Toast Notifications**: User feedback for all actions
- **Loading States**: Visual feedback during API calls
- **Error Handling**: Graceful error messages

## 🔒 Security Features

- **JWT Authentication**: Secure token-based auth
- **Role-based Access**: Student, Staff, Admin roles
- **CORS Protection**: Configured cross-origin requests
- **Rate Limiting**: Prevent API abuse
- **Helmet**: Security headers
- **Input Validation**: Zod schema validation

## 📈 Analytics & Reporting

- **Daily Orders**: Track order volume over time
- **Revenue Calculation**: Total earnings from completed orders
- **Service Breakdown**: Popular service types
- **CSV Export**: Downloadable reports for analysis

## 🚢 Deployment Options

### Option 1: Vercel + Render
- Frontend on Vercel (free)
- Backend on Render (free tier)

### Option 2: VPS
- Ubuntu server with Nginx
- PM2 for process management
- SSL with Let's Encrypt

### Option 3: Docker
- Containerized deployment
- Docker Compose for orchestration

See `docs/DEPLOYMENT.md` for detailed instructions.

## 🧪 Testing the System

### Student Flow
1. Login with phone + OTP
2. Create laundry order
3. Track order status
4. Receive SMS notification (mock)

### Staff Flow
1. Login with credentials
2. View all orders
3. Update order status
4. Trigger SMS notifications

### Admin Flow
1. Login with credentials
2. View analytics
3. Manage pricing
4. Export reports

## 📝 Documentation

- **README.md**: Main project documentation
- **QUICKSTART.md**: 5-minute setup guide
- **docs/API.md**: Complete API reference
- **docs/DEPLOYMENT.md**: Deployment instructions

## 🎯 Key Achievements

✅ Complete frontend with all user interfaces
✅ Full REST API with authentication
✅ PostgreSQL database with Prisma ORM
✅ SMS notification system (mock)
✅ Role-based access control
✅ Analytics and reporting
✅ Mobile-responsive design
✅ Comprehensive documentation
✅ Demo data for testing
✅ Production-ready code

## 🔄 Future Enhancements

- Real SMS integration with Twilio
- QR code generation for order receipts
- Push notifications via Firebase
- Offline support with service workers
- Multi-language support
- Advanced analytics with charts
- Email notifications
- Payment gateway integration
- Mobile app (React Native)

## 📞 Support

For issues or questions:
1. Check documentation in `docs/` folder
2. Review code comments
3. Check API documentation
4. Follow troubleshooting steps in QUICKSTART.md

---

**Built with ❤️ for University Hostels**
