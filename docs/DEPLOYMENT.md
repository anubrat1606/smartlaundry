# Deployment Guide - Smart Laundry Management System

## Prerequisites

- Node.js 18+ and npm
- PostgreSQL 14+
- Twilio account (for SMS) or use mock SMS service

## Local Development Setup

### 1. Clone and Install

```bash
cd smartlaundry
npm install
```

This installs dependencies for both frontend and backend.

### 2. Set up PostgreSQL

Create a database:
```sql
CREATE DATABASE smartlaundry;
```

### 3. Configure Environment Variables

Backend (create `backend/.env`):
```bash
DATABASE_URL="postgresql://postgres:postgres@localhost:5432/smartlaundry"
JWT_SECRET=your-super-secret-jwt-key-change-in-production
NODE_ENV=development
PORT=5000
TWILIO_ACCOUNT_SID=your-twilio-account-sid
TWILIO_AUTH_TOKEN=your-twilio-auth-token
TWILIO_PHONE_NUMBER=+1234567890
FRONTEND_URL=http://localhost:3000
```

Frontend (create `frontend/.env.local`):
```bash
NEXT_PUBLIC_API_URL=http://localhost:5000/api
```

### 4. Initialize Database

```bash
cd backend
npx prisma migrate dev --name init
npx prisma db seed
```

### 5. Run Development Servers

```bash
# From project root
npm run dev
```

This starts:
- Frontend: http://localhost:3000
- Backend API: http://localhost:5000

## Production Deployment

### Option 1: Vercel + Render

#### Frontend (Vercel)

1. Push code to GitHub
2. Import project in Vercel
3. Set environment variables:
   - `NEXT_PUBLIC_API_URL=https://your-backend-url.com/api`
4. Deploy

#### Backend (Render)

1. Push code to GitHub
2. Create new Web Service in Render
3. Configure:
   - Build Command: `cd backend && npm install && npm run build`
   - Start Command: `cd backend && npm start`
4. Add environment variables (see above)
5. Deploy

### Option 2: VPS Deployment (Ubuntu)

#### 1. Set up Server

```bash
# Update system
sudo apt update && sudo apt upgrade -y

# Install Node.js
curl -fsSL https://deb.nodesource.com/setup_18.x | sudo -E bash -
sudo apt install -y nodejs

# Install PostgreSQL
sudo apt install -y postgresql postgresql-contrib
sudo systemctl start postgresql
sudo systemctl enable postgresql

# Install Nginx
sudo apt install -y nginx

# Install PM2
sudo npm install -g pm2
```

#### 2. Set up Database

```bash
sudo -u postgres psql
CREATE DATABASE smartlaundry;
CREATE USER laundry_user WITH PASSWORD 'secure_password';
GRANT ALL PRIVILEGES ON DATABASE smartlaundry TO laundry_user;
\q
```

#### 3. Deploy Application

```bash
# Clone repository
cd /var/www
git clone <your-repo-url> smartlaundry
cd smartlaundry

# Install dependencies
npm install

# Build backend
cd backend
npm run build
npx prisma migrate deploy
npx prisma db seed

# Build frontend
cd ../frontend
npm run build
```

#### 4. Configure PM2

Create `ecosystem.config.js`:
```javascript
module.exports = {
  apps: [
    {
      name: 'smart-laundry-backend',
      script: './backend/dist/index.js',
      env: {
        NODE_ENV: 'production',
        PORT: 5000,
        DATABASE_URL: 'postgresql://laundry_user:password@localhost:5432/smartlaundry',
        JWT_SECRET: 'your-production-secret',
        FRONTEND_URL: 'https://your-domain.com'
      }
    },
    {
      name: 'smart-laundry-frontend',
      script: 'npm',
      args: 'start',
      cwd: './frontend',
      env: {
        NEXT_PUBLIC_API_URL: 'https://your-domain.com/api'
      }
    }
  ]
};
```

Start with PM2:
```bash
pm2 start ecosystem.config.js
pm2 save
pm2 startup
```

#### 5. Configure Nginx

Create `/etc/nginx/sites-available/smartlaundry`:
```nginx
server {
    listen 80;
    server_name your-domain.com;

    location / {
        proxy_pass http://localhost:3000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_cache_bypass $http_upgrade;
    }

    location /api {
        proxy_pass http://localhost:5000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_cache_bypass $http_upgrade;
    }
}
```

Enable site:
```bash
sudo ln -s /etc/nginx/sites-available/smartlaundry /etc/nginx/sites-enabled/
sudo nginx -t
sudo systemctl reload nginx
```

#### 6. SSL with Let's Encrypt

```bash
sudo apt install -y certbot python3-certbot-nginx
sudo certbot --nginx -d your-domain.com
```

## Docker Deployment

### Dockerfile (Backend)

Create `backend/Dockerfile`:
```dockerfile
FROM node:18-alpine
WORKDIR /app
COPY package*.json ./
RUN npm ci --only=production
COPY . .
RUN npm run build
EXPOSE 5000
CMD ["npm", "start"]
```

### Dockerfile (Frontend)

Create `frontend/Dockerfile`:
```dockerfile
FROM node:18-alpine
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
RUN npm run build
EXPOSE 3000
CMD ["npm", "start"]
```

### Docker Compose

Create `docker-compose.yml`:
```yaml
version: '3.8'

services:
  postgres:
    image: postgres:14
    environment:
      POSTGRES_DB: smartlaundry
      POSTGRES_USER: laundry
      POSTGRES_PASSWORD: laundry_password
    volumes:
      - postgres_data:/var/lib/postgresql/data
    ports:
      - "5432:5432"

  backend:
    build: ./backend
    ports:
      - "5000:5000"
    environment:
      DATABASE_URL: postgresql://laundry:laundry_password@postgres:5432/smartlaundry
      JWT_SECRET: your-secret
      NODE_ENV: production
    depends_on:
      - postgres

  frontend:
    build: ./frontend
    ports:
      - "3000:3000"
    environment:
      NEXT_PUBLIC_API_URL: http://localhost:5000/api
    depends_on:
      - backend

volumes:
  postgres_data:
```

Run:
```bash
docker-compose up -d
```

## Environment Variables Reference

### Backend
- `DATABASE_URL` - PostgreSQL connection string
- `JWT_SECRET` - Secret for JWT tokens
- `NODE_ENV` - Environment (development/production)
- `PORT` - Server port (default: 5000)
- `TWILIO_ACCOUNT_SID` - Twilio account SID
- `TWILIO_AUTH_TOKEN` - Twilio auth token
- `TWILIO_PHONE_NUMBER` - Twilio phone number
- `FRONTEND_URL` - Frontend URL for CORS

### Frontend
- `NEXT_PUBLIC_API_URL` - Backend API URL

## Monitoring & Logs

### PM2 Monitoring
```bash
pm2 logs smart-laundry-backend
pm2 logs smart-laundry-frontend
pm2 monit
```

### Docker Logs
```bash
docker-compose logs -f
```

## Backup Strategy

### Database Backup
```bash
# Backup
pg_dump smartlaundry > backup_$(date +%Y%m%d).sql

# Restore
psql smartlaundry < backup_20240125.sql
```

### Automated Backups (Cron)
```bash
# Add to crontab
0 2 * * * pg_dump smartlaundry > /backups/laundry_$(date +\%Y\%m\%d).sql
```

## Troubleshooting

### Database Connection Issues
```bash
# Check PostgreSQL status
sudo systemctl status postgresql

# Check logs
sudo tail -f /var/log/postgresql/postgresql-14-main.log
```

### Port Already in Use
```bash
# Find process using port
lsof -i :5000

# Kill process
kill -9 <PID>
```

### Nginx Issues
```bash
# Test configuration
sudo nginx -t

# Reload Nginx
sudo systemctl reload nginx

# Check logs
sudo tail -f /var/log/nginx/error.log
```

## Security Checklist

- [ ] Change default passwords
- [ ] Use strong JWT secret
- [ ] Enable HTTPS (SSL certificates)
- [ ] Configure firewall (UFW)
- [ ] Set up database backups
- [ ] Enable rate limiting
- [ ] Use environment variables for secrets
- [ ] Keep dependencies updated
- [ ] Monitor logs regularly
- [ ] Set up alerting for errors
