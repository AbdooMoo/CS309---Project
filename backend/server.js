import express from 'express';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import dotenv from 'dotenv';
import { connectDB } from './config/db.js';
import { seedInitialData } from './config/seed.js';
import { csrfProtection, getAllowedOrigins } from './middleware/auth.js';
import userRoutes from './routes/userRoutes.js';
import courseRoutes from './routes/courseRoutes.js';
import sessionRoutes from './routes/sessionRoutes.js';
import attendanceRoutes from './routes/attendanceRoutes.js';
import reviewRoutes from './routes/reviewRoutes.js';
import cartRoutes from './routes/cartRoutes.js';
import favoriteRoutes from './routes/favoriteRoutes.js';

dotenv.config();

const app = express();
const PORT = process.env.PORT || 5000;

app.set('trust proxy', 1);

app.use(
  cors({
    origin(origin, callback) {
      if (!origin) {
        return callback(null, true);
      }
      const allowed = getAllowedOrigins();
      if (allowed.includes(origin)) {
        return callback(null, true);
      }
      const err = new Error('Origin not allowed by CORS');
      err.status = 403;
      return callback(err);
    },
    credentials: true,
  })
);
app.use(cookieParser());
app.use(express.json({ limit: '1mb' }));

let seedPromise = null;
async function ensureDatabase(req, res, next) {
  if (!process.env.MONGO_URI) {
    return next();
  }
  try {
    await connectDB();
    if (!seedPromise) {
      seedPromise = seedInitialData().catch((err) => {
        seedPromise = null;
        throw err;
      });
    }
    await seedPromise;
    return next();
  } catch (error) {
    return next(error);
  }
}

app.get('/api/health', (req, res) => {
  res.status(200).json({ status: 'ok', service: 'UniTrack API' });
});

app.use('/api', csrfProtection);
app.use('/api', ensureDatabase);

app.use('/api/users', userRoutes);
app.use('/api/courses', courseRoutes);
app.use('/api/sessions', sessionRoutes);
app.use('/api/attendance', attendanceRoutes);
app.use('/api/reviews', reviewRoutes);
app.use('/api/cart', cartRoutes);
app.use('/api/favorites', favoriteRoutes);

app.use((err, req, res, next) => {
  res.status(err.status || 500).json({ message: err.message || 'Internal server error' });
});

async function startServer() {
  try {
    if (process.env.MONGO_URI) {
      await connectDB();
      if (!seedPromise) {
        seedPromise = seedInitialData();
      }
      await seedPromise;
    }
    app.listen(PORT, () => {
      console.log(`Server running on port ${PORT}`);
    });
  } catch (error) {
    console.error('Failed to start server:', error.message);
    process.exit(1);
  }
}

if (!process.env.VERCEL) {
  startServer();
}

export default app;
