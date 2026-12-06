import cors from 'cors';
import express, { type NextFunction, type Request, type Response } from 'express';
import helmet from 'helmet';
import { isDatabaseConfigured, isDatabaseConnected } from './config/db.js';
import { env } from './config/env.js';
import { isFirebaseConfigured } from './config/firebase.js';
import { requireAuth, type createAuthMiddleware } from './middleware/auth.js';
import { createChatRouter } from './routes/chat.js';
import { createConversationsRouter } from './routes/conversations.js';
import { MongooseConversationStore, type ConversationStore } from './services/conversationStore.js';
import { deepSeekClient, isDeepSeekConfigured, type AIClient } from './services/deepseek.js';

export interface CreateAppOptions {
  authMiddleware?: ReturnType<typeof createAuthMiddleware>;
  conversationStore?: ConversationStore;
  aiClient?: AIClient;
}

/**
 * Creates and configures the Express application instance without binding a port.
 * Dependencies can be overridden for isolated testing.
 */
export function createApp(options: CreateAppOptions = {}) {
  const app = express();
  const authMiddleware = options.authMiddleware ?? requireAuth;
  const conversationStore = options.conversationStore ?? new MongooseConversationStore();
  const aiClient = options.aiClient ?? deepSeekClient;

  app.use(helmet());
  app.use(
    cors({
      origin: (origin, callback) => {
        // Allow non-browser requests (e.g., curl, health checks, same-origin server calls)
        if (!origin || env.clientOrigins.includes(origin)) {
          callback(null, true);
          return;
        }
        callback(new Error(`Origin ${origin} is not allowed by CORS`));
      },
      credentials: true,
    })
  );
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.status(200).json({
      status: 'ok',
      service: 'super-ai-api',
      environment: env.nodeEnv,
      timestamp: new Date().toISOString(),
      services: {
        database: isDatabaseConnected()
          ? 'connected'
          : isDatabaseConfigured()
            ? 'configured-disconnected'
            : 'not-configured',
        auth: isFirebaseConfigured() ? 'configured' : 'not-configured',
        ai: isDeepSeekConfigured() ? 'configured' : 'not-configured',
      },
    });
  });

  app.use('/api/conversations', authMiddleware, createConversationsRouter(conversationStore));
  app.use('/api/chat', authMiddleware, createChatRouter(conversationStore, aiClient));

  // 404 fallback for unknown API routes
  app.use('/api', (_req: Request, res: Response) => {
    res.status(404).json({ error: 'API route not found' });
  });

  // Centralized error handler
  app.use((err: Error, _req: Request, res: Response, _next: NextFunction) => {
    const status = err.message.includes('not allowed by CORS') ? 403 : 500;
    const message =
      env.nodeEnv === 'production' && status === 500
        ? 'Internal server error'
        : err.message || 'Internal server error';

    res.status(status).json({ error: message });
  });

  return app;
}
