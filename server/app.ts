import express from 'express';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import rateLimit from 'express-rate-limit';
import path from 'path';
import authRouter from './routes/auth';
import flocksRouter from './routes/flocks';
import membershipRouter from './routes/membership';
import communityRouter from './routes/community';
import chatRouter from './routes/chat';
import eventsRouter from './routes/events';
import expensesRouter from './routes/expenses';
import notificationsRouter from './routes/notifications';

export function createApp() {
  const app = express();

  app.use(
    cors({
      origin: true,
      credentials: true,
    }),
  );
  app.use(express.json({ limit: '2mb' }));
  app.use(cookieParser());

  // Basic rate-limiting against spam/abuse
  const apiLimiter = rateLimit({
    windowMs: 60 * 1000,
    max: 300,
    standardHeaders: true,
    legacyHeaders: false,
  });
  app.use('/api', apiLimiter);

  app.use('/uploads', express.static(path.resolve(process.cwd(), 'uploads')));

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', service: 'xplorwing-flocks-api' });
  });

  app.use('/api/auth', authRouter);
  app.use('/api', flocksRouter);
  app.use('/api', membershipRouter);
  app.use('/api', communityRouter);
  app.use('/api', chatRouter);
  app.use('/api', eventsRouter);
  app.use('/api', expensesRouter);
  app.use('/api', notificationsRouter);

  app.use((err: Error, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
    console.error('[API Error]', err);
    res.status(400).json({ error: err.message || 'Unexpected server error' });
  });

  return app;
}
