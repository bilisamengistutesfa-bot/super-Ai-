import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type { Request, Response } from 'express';
import { AuthConfigError, createAuthMiddleware } from '../src/middleware/auth.js';

function createMockRes() {
  const state: { statusCode: number; body: unknown } = { statusCode: 200, body: undefined };
  const res = {
    status(code: number) {
      state.statusCode = code;
      return this;
    },
    json(payload: unknown) {
      state.body = payload;
      return this;
    },
  } as unknown as Response;

  return { res, state };
}

describe('Firebase Auth Middleware', () => {
  it('rejects requests without Authorization header with 401', async () => {
    const middleware = createAuthMiddleware(async () => ({ uid: 'u1' }));
    const req = { headers: {} } as Request;
    const { res, state } = createMockRes();
    let nextCalled = false;

    await middleware(req, res, () => {
      nextCalled = true;
    });

    assert.equal(nextCalled, false);
    assert.equal(state.statusCode, 401);
  });

  it('rejects malformed Authorization headers with 401', async () => {
    const middleware = createAuthMiddleware(async () => ({ uid: 'u1' }));
    const req = { headers: { authorization: 'Basic abc123' } } as Request;
    const { res, state } = createMockRes();
    let nextCalled = false;

    await middleware(req, res, () => {
      nextCalled = true;
    });

    assert.equal(nextCalled, false);
    assert.equal(state.statusCode, 401);
  });

  it('rejects invalid or expired tokens with 401', async () => {
    const middleware = createAuthMiddleware(async () => {
      throw new Error('Firebase ID token has expired');
    });
    const req = { headers: { authorization: 'Bearer expired-token' } } as Request;
    const { res, state } = createMockRes();
    let nextCalled = false;

    await middleware(req, res, () => {
      nextCalled = true;
    });

    assert.equal(nextCalled, false);
    assert.equal(state.statusCode, 401);
  });

  it('returns 503 when Firebase Admin is not configured', async () => {
    const middleware = createAuthMiddleware(async () => {
      throw new AuthConfigError('Not configured');
    });
    const req = { headers: { authorization: 'Bearer some-token' } } as Request;
    const { res, state } = createMockRes();
    let nextCalled = false;

    await middleware(req, res, () => {
      nextCalled = true;
    });

    assert.equal(nextCalled, false);
    assert.equal(state.statusCode, 503);
  });

  it('attaches req.user and invokes next() on valid token', async () => {
    const middleware = createAuthMiddleware(async (token) => {
      assert.equal(token, 'valid-token');
      return { uid: 'firebase-uid-1', email: 'user@example.com' };
    });
    const req = { headers: { authorization: 'Bearer valid-token' } } as Request;
    const { res } = createMockRes();
    let nextCalled = false;

    await middleware(req, res, () => {
      nextCalled = true;
    });

    assert.equal(nextCalled, true);
    assert.deepEqual(req.user, { uid: 'firebase-uid-1', email: 'user@example.com' });
  });
});
