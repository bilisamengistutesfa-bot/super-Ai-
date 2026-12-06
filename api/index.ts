import type { IncomingMessage, ServerResponse } from 'node:http';
import { createApp } from '../server/src/app.js';
import {
  connectDatabase,
  isDatabaseConfigured,
  isDatabaseConnected,
} from '../server/src/config/db.js';

const app = createApp();
let connectionPromise: Promise<void> | null = null;

async function ensureDatabaseConnection(): Promise<void> {
  if (!isDatabaseConfigured() || isDatabaseConnected()) {
    return;
  }

  if (!connectionPromise) {
    connectionPromise = connectDatabase().catch((err) => {
      connectionPromise = null;
      throw err;
    });
  }

  await connectionPromise;
}

export default async function handler(req: IncomingMessage, res: ServerResponse): Promise<void> {
  try {
    await ensureDatabaseConnection();
  } catch (err) {
    console.error('MongoDB connection error in serverless handler:', err);
  }

  app(req, res);
}
