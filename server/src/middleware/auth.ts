import type { NextFunction, Request, Response } from 'express';
import { getFirebaseAuth, isFirebaseConfigured } from '../config/firebase.js';

export interface AuthenticatedUser {
  uid: string;
  email?: string;
}

declare global {
  namespace Express {
    interface Request {
      user?: AuthenticatedUser;
    }
  }
}

export type TokenVerifier = (token: string) => Promise<AuthenticatedUser>;

const defaultVerifier: TokenVerifier = async (token: string) => {
  if (!isFirebaseConfigured()) {
    throw new AuthConfigError('Firebase Admin credentials are not configured');
  }

  const decoded = await getFirebaseAuth().verifyIdToken(token);
  return {
    uid: decoded.uid,
    email: decoded.email,
  };
};

export class AuthConfigError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'AuthConfigError';
  }
}

function extractBearerToken(authorizationHeader: string | undefined): string | null {
  if (!authorizationHeader) return null;
  const parts = authorizationHeader.trim().split(/\s+/);
  if (parts.length !== 2) return null;
  const [scheme, token] = parts;
  if (!scheme || scheme.toLowerCase() !== 'bearer' || !token) return null;
  return token;
}

/**
 * Creates middleware that requires a valid Firebase ID token in the Authorization header.
 * Accepts an optional custom verifier for isolated unit/route testing.
 */
export function createAuthMiddleware(verifyToken: TokenVerifier = defaultVerifier) {
  return async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    const token = extractBearerToken(req.headers.authorization);
    if (!token) {
      res.status(401).json({ error: 'Authentication required. Provide a Bearer token.' });
      return;
    }

    try {
      const user = await verifyToken(token);
      if (!user.uid) {
        res.status(401).json({ error: 'Invalid authentication token.' });
        return;
      }

      req.user = user;
      next();
    } catch (err) {
      if (err instanceof AuthConfigError) {
        res.status(503).json({ error: 'Authentication service is not configured.' });
        return;
      }

      res.status(401).json({ error: 'Invalid or expired authentication token.' });
    }
  };
}

export const requireAuth = createAuthMiddleware();
