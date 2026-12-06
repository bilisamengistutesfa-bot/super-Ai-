import dns from 'node:dns';
import mongoose from 'mongoose';
import { env } from './env.js';

const LOOPBACK_DNS_HOSTS = new Set(['127.0.0.1', '::1']);

function ensureSrvDnsResolver(uri: string): void {
  if (!uri.startsWith('mongodb+srv://')) return;
  const servers = dns.getServers();
  if (servers.length > 0 && servers.every((s) => LOOPBACK_DNS_HOSTS.has(s))) {
    // Node's c-ares resolver on some Windows setups defaults to loopback (127.0.0.1),
    // which causes SRV lookups for mongodb+srv:// to fail with ECONNREFUSED.
    dns.setServers(['1.1.1.1', '8.8.8.8']);
  }
}

export function isDatabaseConfigured(): boolean {
  return env.mongodbUri.trim().length > 0;
}

export function isDatabaseConnected(): boolean {
  return mongoose.connection.readyState === 1;
}

/**
 * Connects to MongoDB using Mongoose with strict query filtering enabled.
 */
export async function connectDatabase(uri = env.mongodbUri): Promise<void> {
  if (!uri.trim()) {
    throw new Error('MONGODB_URI is not configured in environment variables.');
  }

  ensureSrvDnsResolver(uri);
  mongoose.set('strictQuery', true);
  await mongoose.connect(uri, {
    serverSelectionTimeoutMS: 15000,
    connectTimeoutMS: 15000,
    family: 4,
  });
}

export async function disconnectDatabase(): Promise<void> {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }
}
