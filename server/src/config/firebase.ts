import { cert, getApps, initializeApp, type App } from 'firebase-admin/app';
import { getAuth, type Auth } from 'firebase-admin/auth';
import { env } from './env.js';

export function isFirebaseConfigured(): boolean {
  return Boolean(
    env.firebase.projectId.trim() &&
      env.firebase.clientEmail.trim() &&
      env.firebase.privateKey.trim()
  );
}

function getFirebaseApp(): App {
  const existing = getApps()[0];
  if (existing) {
    return existing;
  }

  if (!isFirebaseConfigured()) {
    throw new Error(
      'Firebase Admin credentials are missing. Set FIREBASE_PROJECT_ID, FIREBASE_CLIENT_EMAIL, and FIREBASE_PRIVATE_KEY.'
    );
  }

  return initializeApp({
    credential: cert({
      projectId: env.firebase.projectId,
      clientEmail: env.firebase.clientEmail,
      privateKey: env.firebase.privateKey,
    }),
  });
}

export function getFirebaseAuth(): Auth {
  return getAuth(getFirebaseApp());
}
