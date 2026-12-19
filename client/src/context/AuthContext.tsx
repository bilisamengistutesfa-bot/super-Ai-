import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signOut,
  updateProfile,
  type User,
} from 'firebase/auth';
import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { formatAuthError } from '../lib/authErrors.ts';
import { getFirebaseClientAuth, isFirebaseClientConfigured } from '../lib/firebase.ts';

interface AuthContextValue {
  user: User | null;
  loading: boolean;
  isConfigured: boolean;
  signIn: (email: string, password: string) => Promise<void>;
  register: (email: string, password: string, name?: string) => Promise<void>;
  resetPassword: (email: string) => Promise<void>;
  logout: () => Promise<void>;
  getIdToken: () => Promise<string>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState<boolean>(isFirebaseClientConfigured);

  useEffect(() => {
    if (!isFirebaseClientConfigured) {
      setLoading(false);
      return;
    }

    const auth = getFirebaseClientAuth();
    const unsubscribe = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      setLoading(false);
    });

    return unsubscribe;
  }, []);

  const signIn = useCallback(async (email: string, password: string) => {
    try {
      const auth = getFirebaseClientAuth();
      await signInWithEmailAndPassword(auth, email.trim(), password);
    } catch (error) {
      throw new Error(formatAuthError(error));
    }
  }, []);

  const register = useCallback(async (email: string, password: string, name?: string) => {
    try {
      const auth = getFirebaseClientAuth();
      const credential = await createUserWithEmailAndPassword(auth, email.trim(), password);
      const trimmedName = name?.trim();
      if (trimmedName) {
        await updateProfile(credential.user, { displayName: trimmedName });
      }
    } catch (error) {
      throw new Error(formatAuthError(error));
    }
  }, []);

  const logout = useCallback(async () => {
    if (!isFirebaseClientConfigured) return;
    const auth = getFirebaseClientAuth();
    await signOut(auth);
  }, []);

  const resetPassword = useCallback(async (email: string) => {
    try {
      const auth = getFirebaseClientAuth();
      await sendPasswordResetEmail(auth, email.trim());
    } catch (error) {
      throw new Error(formatAuthError(error));
    }
  }, []);

  const getIdToken = useCallback(async () => {
    const auth = getFirebaseClientAuth();
    if (!auth.currentUser) {
      throw new Error('You must be signed in to perform this action.');
    }
    return auth.currentUser.getIdToken();
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        isConfigured: isFirebaseClientConfigured,
        signIn,
        register,
        resetPassword,
        logout,
        getIdToken,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return ctx;
}
