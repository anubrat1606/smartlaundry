# Smart Laundry Management System

A complete laundry management solution for university hostels that eliminates the need for students to physically check laundry status.

## Features

- **Student Portal**: Submit laundry orders, track status, view history
- **Laundry Staff Dashboard**: Manage orders, update status
- **Admin Dashboard**: Analytics, pricing management, staff management
- **SMS Notifications**: Automatic alerts when laundry is ready
- **OTP Authentication**: Secure login without passwords

## Tech Stack

- **Frontend**: Next.js 14, TypeScript, Tailwind CSS, shadcn/ui
- **Backend**: Express.js, TypeScript
- **Database**: PostgreSQL with Prisma ORM
- **SMS**: Twilio (easily replaceable)

## Project Structure

```
smartlaundry/
├── frontend/          # Next.js frontend
├── backend/           # Express backend
├── database/          # Database schema and migrations
└── docs/             # Documentation
```

## Quick Start

1. Install dependencies:
```bash
npm install
```

2. Set up environment variables (see `.env.example` files)

3. Initialize database:
```bash
cd backend
npx prisma migrate dev
npx prisma db seed
```

4. Run development servers:
```bash
npm run dev
```

Frontend runs at http://localhost:3000
Backend API runs at http://localhost:5000

## Environment Setup

### Frontend (.env.local)
```
NEXT_PUBLIC_API_URL=http://localhost:5000/api
```

### Backend (.env)
```
DATABASE_URL="postgresql://user:password@localhost:5432/smartlaundry"
JWT_SECRET=your-secret-key
TWILIO_ACCOUNT_SID=your-twilio-sid
TWILIO_AUTH_TOKEN=your-twilio-token
TWILIO_PHONE_NUMBER=your-twilio-phone
NODE_ENV=development
```

## Deployment

See `docs/DEPLOYMENT.md` for detailed deployment instructions.

## API Documentation

See `docs/API.md` for complete API documentation.

## License

MIT
# smartlaundry
