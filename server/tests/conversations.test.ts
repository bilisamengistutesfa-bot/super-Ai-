import assert from 'node:assert/strict';
import type { AddressInfo } from 'node:net';
import { after, before, describe, it } from 'node:test';
import { Types } from 'mongoose';
import { createApp } from '../src/app.js';
import { createAuthMiddleware } from '../src/middleware/auth.js';
import type { ConversationDTO, ConversationWithMessagesDTO } from '../src/services/conversationStore.js';
import { InMemoryConversationStore } from './inMemoryStore.js';

describe('Conversations CRUD Routes & User Isolation', () => {
  const store = new InMemoryConversationStore();
  const authMiddleware = createAuthMiddleware(async (token) => {
    if (token === 'token-alice') return { uid: 'alice', email: 'alice@example.com' };
    if (token === 'token-bob') return { uid: 'bob', email: 'bob@example.com' };
    throw new Error('Invalid token');
  });

  const app = createApp({ authMiddleware, conversationStore: store });
  let server: ReturnType<typeof app.listen>;
  let baseUrl: string;

  before(async () => {
    await new Promise<void>((resolve) => {
      server = app.listen(0, () => {
        const address = server.address() as AddressInfo;
        baseUrl = `http://127.0.0.1:${address.port}`;
        resolve();
      });
    });
  });

  after(async () => {
    await new Promise<void>((resolve, reject) => {
      server.close((err) => (err ? reject(err) : resolve()));
    });
  });

  it('rejects unauthenticated access to /api/conversations', async () => {
    const res = await fetch(`${baseUrl}/api/conversations`);
    assert.equal(res.status, 401);
  });

  it('creates, lists, reads, renames, and deletes user-owned conversations', async () => {
    const createRes = await fetch(`${baseUrl}/api/conversations`, {
      method: 'POST',
      headers: {
        Authorization: 'Bearer token-alice',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ title: 'First-principles thinking' }),
    });
    assert.equal(createRes.status, 201);
    const created = (await createRes.json()) as { conversation: ConversationDTO };
    assert.equal(created.conversation.title, 'First-principles thinking');
    assert.equal(created.conversation.userId, 'alice');

    const convId = created.conversation.id;

    store.messages.set(convId, [
      {
        id: new Types.ObjectId().toString(),
        conversationId: convId,
        userId: 'alice',
        role: 'user',
        content: 'What is inversion?',
        createdAt: new Date().toISOString(),
      },
    ]);

    const bobListRes = await fetch(`${baseUrl}/api/conversations`, {
      headers: { Authorization: 'Bearer token-bob' },
    });
    assert.equal(bobListRes.status, 200);
    const bobList = (await bobListRes.json()) as { conversations: ConversationDTO[] };
    assert.equal(bobList.conversations.length, 0);

    const bobGetRes = await fetch(`${baseUrl}/api/conversations/${convId}`, {
      headers: { Authorization: 'Bearer token-bob' },
    });
    assert.equal(bobGetRes.status, 404);

    const bobPatchRes = await fetch(`${baseUrl}/api/conversations/${convId}`, {
      method: 'PATCH',
      headers: {
        Authorization: 'Bearer token-bob',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ title: 'Hijacked' }),
    });
    assert.equal(bobPatchRes.status, 404);

    const bobDeleteRes = await fetch(`${baseUrl}/api/conversations/${convId}`, {
      method: 'DELETE',
      headers: { Authorization: 'Bearer token-bob' },
    });
    assert.equal(bobDeleteRes.status, 404);

    const aliceGetRes = await fetch(`${baseUrl}/api/conversations/${convId}`, {
      headers: { Authorization: 'Bearer token-alice' },
    });
    assert.equal(aliceGetRes.status, 200);
    const aliceDetail = (await aliceGetRes.json()) as ConversationWithMessagesDTO;
    assert.equal(aliceDetail.conversation.id, convId);
    assert.equal(aliceDetail.messages.length, 1);

    const alicePatchRes = await fetch(`${baseUrl}/api/conversations/${convId}`, {
      method: 'PATCH',
      headers: {
        Authorization: 'Bearer token-alice',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ title: 'Charlie Munger Inversion' }),
    });
    assert.equal(alicePatchRes.status, 200);
    const renamed = (await alicePatchRes.json()) as { conversation: ConversationDTO };
    assert.equal(renamed.conversation.title, 'Charlie Munger Inversion');

    const aliceDeleteRes = await fetch(`${baseUrl}/api/conversations/${convId}`, {
      method: 'DELETE',
      headers: { Authorization: 'Bearer token-alice' },
    });
    assert.equal(aliceDeleteRes.status, 200);
    assert.equal(store.messages.has(convId), false);

    const afterDeleteRes = await fetch(`${baseUrl}/api/conversations/${convId}`, {
      headers: { Authorization: 'Bearer token-alice' },
    });
    assert.equal(afterDeleteRes.status, 404);
  });

  it('validates conversation IDs and titles with 400 responses', async () => {
    const badIdRes = await fetch(`${baseUrl}/api/conversations/not-an-object-id`, {
      headers: { Authorization: 'Bearer token-alice' },
    });
    assert.equal(badIdRes.status, 400);

    const emptyTitleRes = await fetch(`${baseUrl}/api/conversations`, {
      method: 'POST',
      headers: {
        Authorization: 'Bearer token-alice',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ title: '   ' }),
    });
    assert.equal(emptyTitleRes.status, 400);
  });

  it('returns 503 when database is unavailable', async () => {
    store.simulateDbDown = true;
    try {
      const res = await fetch(`${baseUrl}/api/conversations`, {
        headers: { Authorization: 'Bearer token-alice' },
      });
      assert.equal(res.status, 503);
    } finally {
      store.simulateDbDown = false;
    }
  });
});
