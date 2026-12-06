import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { formatAuthError } from '../src/lib/authErrors.ts';

describe('formatAuthError', () => {
  it('maps known Firebase auth error codes to user-friendly messages', () => {
    assert.equal(
      formatAuthError({ code: 'auth/invalid-credential' }),
      'Invalid email or password.'
    );
    assert.equal(
      formatAuthError({ code: 'auth/email-already-in-use' }),
      'An account with this email already exists.'
    );
    assert.equal(
      formatAuthError({ code: 'auth/weak-password' }),
      'Password must be at least 6 characters long.'
    );
  });

  it('falls back to Error.message or generic text for unknown errors', () => {
    assert.equal(formatAuthError(new Error('Custom error')), 'Custom error');
    assert.equal(formatAuthError('unexpected'), 'Authentication failed. Please try again.');
  });
});
