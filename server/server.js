import dns from "node:dns";

try {
  dns.setServers(["8.8.8.8", "1.1.1.1"]);
} catch (e) {}
import fs from 'fs';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import cors from 'cors';

import connectDB from './config/db.js';
import Service from './models/Service.js';

import serviceRoutes from './routes/serviceRoutes.js';
import orderRoutes from './routes/orderRoutes.js';
import reviewRoutes from './routes/reviewRoutes.js';
import authRoutes from './routes/authRoutes.js';
import adminRoutes from './routes/adminRoutes.js';
import franchiseLeadRoutes from './routes/FranchiseLeadRoutes.js';
import paymentRoutes from './routes/paymentRoutes.js';
import walkinOrderRoutes from './routes/walkinOrderRoutes.js';
import processingRoutes from './routes/processingRoutes.js';
import revenueRoutes from './routes/revenueRoutes.js';
import inventoryRoutes from './routes/inventoryRoutes.js';
import expenseRoutes from './routes/expenseRoutes.js';
import analyticsRoutes from './routes/analyticsRoutes.js';

import customerAuthRoutes from './routes/customerAuthRoutes.js';
import customerProfileRoutes from './routes/customerProfileRoutes.js';
import customerAddressRoutes from './routes/customerAddressRoutes.js';
import customerOrderRoutes from './routes/customerOrderRoutes.js';
import customerReviewRoutes from './routes/customerReviewRoutes.js';

// Load environment variables
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const envPaths = [
  path.resolve(process.cwd(), 'config', '.env'),
  path.resolve(process.cwd(), '.env'),
  path.resolve(__dirname, '.env'),
  path.resolve(__dirname, 'config', '.env')
];

let envLoaded = false;
for (const envFile of envPaths) {
  if (fs.existsSync(envFile)) {
    dotenv.config({ path: envFile });
    console.log('Loaded env from:', envFile);
    envLoaded = true;
    break;
  }
}

if (!envLoaded) {
  dotenv.config();
  console.log('Loaded env using default dotenv behavior');
}

console.log('ADMIN_EMAIL=', process.env.ADMIN_EMAIL);
console.log('ADMIN_PASSWORD=', process.env.ADMIN_PASSWORD ? 'FOUND' : 'MISSING');
console.log('JWT_SECRET=', process.env.JWT_SECRET ? 'FOUND' : 'MISSING');

console.log("EMAIL_USER =", process.env.EMAIL_USER);
console.log("EMAIL_PASS =", process.env.EMAIL_PASS ? "FOUND" : "MISSING");

// Connect MongoDB
connectDB();

const app = express();

// Dynamic API responses should not be cached by browsers/CDNs in this app.
app.disable('etag');

// Middleware
const isProduction = process.env.NODE_ENV === 'production';
const envOrigins = [
  process.env.FRONTEND_URL,
  ...(process.env.FRONTEND_URLS || '')
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean),
];

const devOrigins = [
  'http://localhost:5173',
  'http://localhost:5174',
  'https://mrwashwala-hwgn.vercel.app',
  'https://mkariappak-debug-mrwashwala.vercel.app',
];

const allowedOrigins = new Set([
  ...envOrigins,
  ...(isProduction ? [] : devOrigins),
].filter(Boolean));

app.use(
  cors({
    origin: (origin, callback) => {
      if (!origin || allowedOrigins.has(origin) || (!isProduction && /^http:\/\/localhost:\d+$/.test(origin))) {
        callback(null, true);
        return;
      }

      callback(new Error(`CORS blocked for origin: ${origin}`));
    },
    credentials: true,
  })
);

app.use(express.json());

app.use('/api', (req, res, next) => {
  res.set('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
  res.set('Pragma', 'no-cache');
  res.set('Expires', '0');
  next();
});

// =========================
// API Routes
// =========================

app.use('/api/auth', authRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/services', serviceRoutes);
app.use('/api/orders', orderRoutes);
app.use('/api/walkin-orders', walkinOrderRoutes);
app.use('/api/reviews', reviewRoutes);
app.use('/api/franchise-leads', franchiseLeadRoutes);
app.use('/api/payments', paymentRoutes);
app.use('/api/processing', processingRoutes);
app.use('/api/revenue', revenueRoutes);
app.use('/api/inventory', inventoryRoutes);
app.use('/api/expenses', expenseRoutes);
app.use('/api/analytics', analyticsRoutes);

// Customer Mobile App Routes
app.use('/api/customer/auth', customerAuthRoutes);
app.use('/api/customer/profile', customerProfileRoutes);
app.use('/api/customer/addresses', customerAddressRoutes);
app.use('/api/customer/orders', customerOrderRoutes);
app.use('/api/customer/reviews', customerReviewRoutes);

// =========================
// API Status Route
// =========================

app.get('/api-status', (req, res) => {
  res.json({
    status: 'online',
    message: 'Mr. Washwala API is running smoothly',
    timestamp: new Date(),
  });
});

// =========================
// Test Route
// =========================

app.get('/api/test', (req, res) => {
  res.json({
    success: true,
    message: 'MongoDB Working Successfully',
  });
});

// =========================
// Debug Services Route
// =========================

app.get('/debug-services', async (req, res) => {
  try {
    const services = await Service.find({});
    const count = await Service.countDocuments();

    res.json({
      success: true,
      count,
      services,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message,
    });
  }
});

// =========================
// Serve React/Vite Frontend
// =========================

const frontendPath = fileURLToPath(new URL('../client/dist', import.meta.url));

app.use(express.static(frontendPath));

app.get('/', (req, res) => {
  res.sendFile(path.join(frontendPath, 'index.html'));
});

app.get(/^\/(?!api(?:\/|$)|api-status$|debug-services$).*/, (req, res) => {
  res.sendFile(path.join(frontendPath, 'index.html'));
});

// =========================
// Error Handling Middleware
// =========================

app.use((err, req, res, next) => {
  console.error(err.stack);

  res.status(500).json({
    success: false,
    message: 'Something went wrong on the server',
    error:
      process.env.NODE_ENV === 'development'
        ? err.message
        : 'Internal Server Error',
  });
});

// =========================
// Server Port
// =========================

const PORT = process.env.PORT || 5000;

// =========================
// Start Server
// =========================

app.listen(PORT, () => {
  console.log(
    `\x1b[35m%s\x1b[0m`,
    `Server is running in ${
      process.env.NODE_ENV || 'development'
    } mode on port ${PORT}`
  );
});