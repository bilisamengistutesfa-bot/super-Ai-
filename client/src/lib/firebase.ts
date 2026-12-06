import { getApp, getApps, initializeApp, type FirebaseApp } from 'firebase/app';
import { getAuth, type Auth } from 'firebase/auth';

const firebaseConfig = {
  apiKey: import.meta.env?.VITE_FIREBASE_API_KEY?.trim() ?? '',
  authDomain: import.meta.env?.VITE_FIREBASE_AUTH_DOMAIN?.trim() ?? '',
  projectId: import.meta.env?.VITE_FIREBASE_PROJECT_ID?.trim() ?? '',
  storageBucket: import.meta.env?.VITE_FIREBASE_STORAGE_BUCKET?.trim() ?? '',
  messagingSenderId: import.meta.env?.VITE_FIREBASE_MESSAGING_SENDER_ID?.trim() ?? '',
  appId: import.meta.env?.VITE_FIREBASE_APP_ID?.trim() ?? '',
};

export const isFirebaseClientConfigured = Boolean(
  firebaseConfig.apiKey &&
    firebaseConfig.authDomain &&
    firebaseConfig.projectId &&
    firebaseConfig.appId
);

function getOrInitializeApp(): FirebaseApp {
  if (getApps().length > 0) {
    return getApp();
  }

  if (!isFirebaseClientConfigured) {
    throw new Error(
      'Firebase client configuration is missing. Check VITE_FIREBASE_* values in client/.env.'
    );
  }

  return initializeApp(firebaseConfig);
}

export function getFirebaseClientAuth(): Auth {
  return getAuth(getOrInitializeApp());
}
