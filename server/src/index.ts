import { createApp } from './app.js';
import { connectDatabase, disconnectDatabase, isDatabaseConfigured } from './config/db.js';
import { env } from './config/env.js';
import { isFirebaseConfigured } from './config/firebase.js';
import { isDeepSeekConfigured } from './services/deepseek.js';

async function bootstrap() {
  if (!isFirebaseConfigured()) {
    console.warn(
      'Warning: Firebase Admin credentials are not set. Protected routes will return 503 until configured.'
    );
  }

  if (!isDeepSeekConfigured()) {
    console.warn(
      'Warning: DEEPSEEK_API_KEY is not set. Chat streaming will return 503 until configured.'
    );
  }

  const app = createApp();
  const server = app.listen(env.port, () => {
    console.log(`Super AI API listening on http://localhost:${env.port} (${env.nodeEnv})`);
  });

  if (isDatabaseConfigured()) {
    try {
      await connectDatabase();
      console.log('Connected to MongoDB.');
    } catch (err) {
      console.error(
        'MongoDB connection failed on startup (API remains up; DB routes return 503):',
        err instanceof Error ? err.message : err
      );
    }
  } else {
    console.warn('Warning: MONGODB_URI is not set. Database-backed routes will return 503.');
  }

  const shutdown = (signal: string) => {
    console.log(`Received ${signal}. Shutting down Super AI API...`);
    server.close(async () => {
      await disconnectDatabase();
      process.exit(0);
    });
  };

  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
}

bootstrap().catch((err) => {
  console.error('Failed to start Super AI API:', err);
  process.exit(1);
});
