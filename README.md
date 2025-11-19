# Task Management System - Full Stack Application

A comprehensive task management system with React frontend and Node.js/Express backend, using MongoDB Atlas for data persistence.

## 📋 Table of Contents

- [Architecture](#architecture)
- [Prerequisites](#prerequisites)
- [MongoDB Atlas Setup](#mongodb-atlas-setup)
- [Backend Setup](#backend-setup)
- [Frontend Setup](#frontend-setup)
- [Running the Application](#running-the-application)
- [API Documentation](#api-documentation)
- [Migration Status](#migration-status)
- [Deployment](#deployment)

---

## 🏗 Architecture

```
Taskmanagementsoftwaremvp10/
├── backend/                 # Node.js/Express Backend
│   ├── src/
│   │   ├── config/         # Database & app configuration
│   │   ├── models/         # MongoDB/Mongoose models
│   │   ├── routes/         # API route definitions
│   │   ├── controllers/    # Route handlers
│   │   ├── middleware/     # Auth & other middleware
│   │   └── utils/          # Utility functions
│   ├── server.js           # Express server entry point
│   ├── package.json
│   └── .env                # Backend environment variables
│
├── src/                    # React Frontend
│   ├── components/         # React components
│   ├── services/           # API service layer
│   ├── utils/              # Utility functions (includes apiClient)
│   └── ...
│
├── package.json            # Frontend dependencies
├── vite.config.js          # Vite configuration (with proxy)
└── .env                    # Frontend environment variables
```

### Technology Stack

**Backend:**
- Node.js & Express.js
- MongoDB & Mongoose
- JWT for authentication
- bcryptjs for password hashing

**Frontend:**
- React 19
- Vite
- Tailwind CSS
- Lucide React icons

---

## ✅ Prerequisites

- **Node.js** (v18+) - [Download](https://nodejs.org/)
- **npm** package manager
- **MongoDB Atlas Account** (free tier) - [Sign up](https://www.mongodb.com/cloud/atlas)

---

## 🗄 MongoDB Atlas Setup

### Step 1: Create MongoDB Atlas Cluster

1. Go to [MongoDB Atlas](https://www.mongodb.com/cloud/atlas)
2. Create account and login
3. Click **"Build a Database"** → Choose **FREE** M0 cluster
4. Select cloud provider and region
5. Name your cluster: `taskmanagement-cluster`
6. Click **"Create Cluster"**

### Step 2: Create Database User

1. **Database Access** → **"Add New Database User"**
2. Username: `taskmanager`
3. Generate strong password (save it!)
4. Privileges: **"Read and write to any database"**

### Step 3: Whitelist IP Address

1. **Network Access** → **"Add IP Address"**
2. For development: **"Allow Access from Anywhere"** (0.0.0.0/0)
3. ⚠️ Production: Whitelist specific IPs only

### Step 4: Get Connection String

1. **Database** → **"Connect"** → **"Connect your application"**
2. Copy connection string:
   ```
   mongodb+srv://taskmanager:YOUR_PASSWORD@cluster.mongodb.net/taskmanagement?retryWrites=true&w=majority
   ```
3. Replace `YOUR_PASSWORD` with your database password

---

## 🔧 Backend Setup

### Step 1: Install Dependencies

```bash
cd backend
npm install
```

### Step 2: Configure Environment Variables

Edit `backend/.env`:

```env
NODE_ENV=development
PORT=5000

# Replace with your MongoDB Atlas connection string
MONGODB_URI=mongodb+srv://taskmanager:YOUR_PASSWORD@cluster.mongodb.net/taskmanagement

# Generate a strong secret (min 32 characters)
JWT_SECRET=your-super-secret-jwt-key-change-in-production
JWT_EXPIRES_IN=7d

FRONTEND_URL=http://localhost:5173
```

### Step 3: Seed Database (Optional)

Create initial admin user and roles:

```bash
cd backend
npm run seed
```

### Step 4: Start Backend Server

```bash
npm run dev    # Development mode
# or
npm start      # Production mode
```

Expected output:
```
🚀 Server is running on port 5000
MongoDB Connected: cluster.mongodb.net
```

---

## ⚛️ Frontend Setup

### Step 1: Install Dependencies

```bash
# From project root
npm install
```

### Step 2: Environment Variables

`.env` is already configured:

```env
VITE_API_BASE_URL=http://localhost:5000/api
VITE_API_TIMEOUT=30000
```

### Step 3: Start Frontend

```bash
npm run dev
```

App available at: **http://localhost:5173**

---

## 🚀 Running the Application

### Development (Both Servers)

**Terminal 1 - Backend:**
```bash
cd backend && npm run dev
```

**Terminal 2 - Frontend:**
```bash
npm run dev
```

### Access Points

- Frontend: http://localhost:5173
- Backend API: http://localhost:5000
- Health Check: http://localhost:5000/health

### Default Credentials

```
Username: admin
Password: admin123
```

⚠️ **Change immediately in production!**

---

## 📡 API Endpoints

### Authentication
- `POST /api/auth/login` - User login
- `POST /api/auth/register` - Create user
- `GET /api/auth/me` - Get current user
- `GET /api/auth/verify` - Verify token

### Tasks
- `GET /api/tasks` - Get all tasks
- `GET /api/tasks/:id` - Get task by ID
- `POST /api/tasks` - Create task
- `PUT /api/tasks/:id` - Update task
- `POST /api/tasks/:id/submit` - Submit for review
- `POST /api/tasks/:id/approve` - Approve task
- `POST /api/tasks/:id/doubts` - Add doubt

### Users
- `GET /api/users` - Get all users
- `GET /api/users/roles` - Get roles
- `GET /api/users/positions` - Get positions

### Categories
- `GET /api/categories` - Get all categories
- `GET /api/categories/tree` - Get hierarchy

### Workflows
- `GET /api/workflows` - Get all workflows
- `POST /api/workflows` - Create workflow (Admin)

### Wallets
- `GET /api/wallets/:userId` - Get wallet
- `GET /api/wallets/:userId/balance` - Get balance
- `POST /api/wallets/:userId/withdrawals` - Request withdrawal

---

## 🔄 Migration Status

### ✅ Completed
- Backend API fully implemented
- MongoDB models created
- API client utility (`src/utils/apiClient.js`)
- Auth service migrated to API
- Vite proxy configured

### ⚠️ In Progress
- Other services still use localStorage
- Need to update: task, user, category, workflow services

### How to Complete Migration

Update each service to use API client:

**Before (localStorage):**
```javascript
const tasks = JSON.parse(localStorage.getItem('taskManagement_tasks')) || [];
```

**After (API):**
```javascript
import apiClient from '../utils/apiClient';
const response = await apiClient.get('/tasks');
const tasks = response.data.tasks || [];
```

---

## 🗃 Database Seeding

Create `backend/src/scripts/seedDatabase.js` and run:

```bash
mkdir -p backend/src/scripts
node backend/src/scripts/seedDatabase.js
```

This creates:
- Default roles (Admin, Doer, Checker, Team Leader)
- Default positions
- Admin user account

---

## 🌐 Deployment Guide

### Recommended Platforms

**Backend:**
- Render.com (Free tier)
- Railway.app
- Heroku

**Frontend:**
- Vercel (Recommended)
- Netlify

**Database:**
- MongoDB Atlas (already set up)

### Production Environment Variables

**Backend:**
```env
NODE_ENV=production
MONGODB_URI=<your-atlas-connection>
JWT_SECRET=<strong-secret-64-chars>
FRONTEND_URL=https://yourdomain.com
```

**Frontend:**
```env
VITE_API_BASE_URL=https://api.yourdomain.com/api
```

### Security Checklist
- [ ] Change default admin password
- [ ] Use strong JWT secret (64+ chars)
- [ ] Enable HTTPS
- [ ] Restrict MongoDB IP whitelist
- [ ] Configure CORS properly
- [ ] Add rate limiting
- [ ] Enable logging & monitoring

---

## 📝 Next Steps

1. **Complete Service Migration:**
   - Update task service to use API
   - Update user service to use API
   - Update category service to use API

2. **Set Up MongoDB Atlas:**
   - Create cluster
   - Get connection string
   - Update backend .env

3. **Test Everything:**
   - Run backend: `cd backend && npm run dev`
   - Run frontend: `npm run dev`
   - Test login with admin credentials

4. **Deploy to Production:**
   - Deploy backend to Render/Railway
   - Deploy frontend to Vercel
   - Update environment variables

---

## 🆘 Troubleshooting

**Backend won't start:**
- Check MongoDB connection string
- Ensure all env variables are set
- Check port 5000 is not in use

**Frontend can't connect to API:**
- Ensure backend is running on port 5000
- Check VITE_API_BASE_URL in .env
- Clear browser cache

**Database connection fails:**
- Verify MongoDB Atlas credentials
- Check IP whitelist settings
- Ensure cluster is active

---

**Built with ❤️ using React, Node.js, Express, and MongoDB**
