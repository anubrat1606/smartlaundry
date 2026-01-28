# Quick Start Guide - Smart Laundry Management System

## What You'll Need

- Node.js 18+ installed
- PostgreSQL 14+ installed
- Basic command line knowledge

## Setup in 5 Minutes

### 1. Install Dependencies

```bash
cd smartlaundry
npm install
```

### 2. Set Up Database

Create a PostgreSQL database named `smartlaundry`.

### 3. Configure Environment

Create `backend/.env`:
```
DATABASE_URL="postgresql://postgres:postgres@localhost:5432/smartlaundry"
JWT_SECRET=dev-secret-key-change-in-production
NODE_ENV=development
PORT=5000
FRONTEND_URL=http://localhost:3000
```

Create `frontend/.env.local`:
```
NEXT_PUBLIC_API_URL=http://localhost:5000/api
```

### 4. Initialize Database

```bash
cd backend
npx prisma migrate dev --name init
npx prisma db seed
```

### 5. Start the Application

```bash
cd ..
npm run dev
```

Visit http://localhost:3000

## Demo Credentials

### Student Login
- Phone: `+919876543212`
- OTP: `123456`

### Staff Login
- Email: `staff@laundry.com`
- Password: `staff123`

### Admin Login
- Email: `admin@laundry.com`
- Password: `admin123`

## Testing the System

### 1. Student Flow

1. Go to http://localhost:3000
2. Click "Student Portal"
3. Enter phone `+919876543212` and OTP `123456`
4. Create a new laundry order:
   - Hostel: Hostel A
   - Room: 101
   - Clothes: 5
   - Service: Wash + Iron
   - Priority: No
5. View your order and track status

### 2. Staff Flow

1. Go to http://localhost:3000
2. Click "Staff Dashboard"
3. Login with staff credentials
4. View all orders
5. Update order status:
   - Click "Start Washing"
   - Click "Start Ironing"
   - Click "Mark Ready" (triggers SMS)
   - Click "Mark Collected"

### 3. Admin Flow

1. Go to http://localhost:3000
2. Click "Admin Panel"
3. Login with admin credentials
4. View analytics dashboard
5. Manage staff members
6. Update pricing
7. Export reports

## Key Features Demonstrated

### For Students
- ✅ OTP-based authentication
- ✅ Create laundry orders
- ✅ Track order status in real-time
- ✅ View order history
- ✅ Get SMS notifications when ready

### For Staff
- ✅ View all orders
- ✅ Filter by hostel/service/priority
- ✅ Update order status with one click
- ✅ Automatic SMS on completion
- ✅ View order statistics

### For Admin
- ✅ Analytics dashboard
- ✅ Revenue tracking
- ✅ Service breakdown
- ✅ Staff management
- ✅ Pricing configuration
- ✅ CSV export

## Troubleshooting

### Port Already in Use
```bash
# Kill process on port 3000
lsof -ti:3000 | xargs kill -9

# Kill process on port 5000
lsof -ti:5000 | xargs kill -9
```

### Database Connection Failed
```bash
# Check PostgreSQL is running
sudo systemctl status postgresql

# Start PostgreSQL
sudo systemctl start postgresql
```

### Build Errors
```bash
# Clear cache and reinstall
rm -rf node_modules package-lock.json
rm -rf frontend/node_modules frontend/.next
rm -rf backend/node_modules backend/dist
npm install
```

## Next Steps

1. **Customize pricing** - Admin dashboard > Pricing Settings
2. **Add real SMS** - Configure Twilio in backend/.env
3. **Deploy to production** - See docs/DEPLOYMENT.md
4. **Customize branding** - Update colors and logos in frontend
5. **Add more hostels** - Update hostel options in student form

## Getting Help

- Check docs/API.md for API documentation
- Check docs/DEPLOYMENT.md for deployment guide
- Review code comments for implementation details

## Architecture Overview

```
smartlaundry/
├── frontend/          # Next.js React application
│   ├── src/app/       # Pages and components
│   │   ├── login/     # Student login page
│   │   ├── student/   # Student dashboard
│   │   ├── staff/     # Staff dashboard
│   │   └── admin/     # Admin dashboard
│   └── package.json
│
├── backend/           # Express.js API
│   ├── src/
│   │   ├── routes/    # API endpoints
│   │   ├── services/  # Business logic
│   │   └── middleware/ # Auth middleware
│   ├── prisma/        # Database schema
│   └── package.json
│
└── docs/              # Documentation
```

Happy coding! 🚀
