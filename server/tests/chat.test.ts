import assert from 'node:assert/strict';
import type { AddressInfo } from 'node:net';
import { after, before, describe, it } from 'node:test';
import { createApp } from '../src/app.js';
import { createAuthMiddleware } from '../src/middleware/auth.js';
import type { ConversationWithMessagesDTO, MessageDTO } from '../src/services/conversationStore.js';
import { DeepSeekAPIError, type AIClient, type ChatCompletionMessage } from '../src/services/deepseek.js';
import { InMemoryConversationStore } from './inMemoryStore.js';

interface ParsedSSEEvent {
  event: string;
  data: unknown;
}

function parseSSEPayload(raw: string): ParsedSSEEvent[] {
  const blocks = raw.split('\n\n').filter((b) => b.trim().length > 0);
  return blocks.map((block) => {
    let event = 'message';
    let dataRaw = '';
    for (const line of block.split('\n')) {
      if (line.startsWith('event:')) event = line.slice(6).trim();
      if (line.startsWith('data:')) dataRaw = line.slice(5).trim();
    }
    return {
      event,
      data: dataRaw ? JSON.parse(dataRaw) : null,
    };
  });
}

describe('POST /api/chat SSE Streaming Route', () => {
  const store = new InMemoryConversationStore();
  let capturedMessages: ChatCompletionMessage[] = [];
  let aiConfigured = true;
  let shouldThrowMidStream = false;

  const mockAiClient: AIClient = {
    isConfigured: () => aiConfigured,
    async *streamChat(messages: ChatCompletionMessage[]) {
      capturedMessages = messages;
      yield 'First, ';
      if (shouldThrowMidStream) {
        throw new DeepSeekAPIError('Upstream timeout', 502);
      }
      yield 'clarify what matters most.';
    },
  };

  const authMiddleware = createAuthMiddleware(async (token) => {
    if (token === 'token-alice') return { uid: 'alice', email: 'alice@example.com' };
    if (token === 'token-bob') return { uid: 'bob', email: 'bob@example.com' };
    throw new Error('Invalid token');
  });

  const app = createApp({
    authMiddleware,
    conversationStore: store,
    aiClient: mockAiClient,
  });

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

  it('requires authentication and validates request body', async () => {
    const unauth = await fetch(`${baseUrl}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ message: 'Hello' }),
    });
    assert.equal(unauth.status, 401);

    const emptyMsg = await fetch(`${baseUrl}/api/chat`, {
      method: 'POST',
      headers: {
        Authorization: 'Bearer token-alice',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ message: '   ' }),
    });
    assert.equal(emptyMsg.status, 400);

    const badConvId = await fetch(`${baseUrl}/api/chat`, {
      method: 'POST',
      headers: {
        Authorization: 'Bearer token-alice',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ conversationId: 'invalid-id', message: 'Hello' }),
    });
    assert.equal(badConvId.status, 400);
  });

  it('returns 503 when DeepSeek API key is not configured', async () => {
    aiConfigured = false;
    try {
      const res = await fetch(`${baseUrl}/api/chat`, {
        method: 'POST',
        headers: {
          Authorization: 'Bearer token-alice',
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ message: 'Help me think through a choice.' }),
      });
      assert.equal(res.status, 503);
    } finally {
      aiConfigured = true;
    }
  });

  it('creates a new auto-titled conversation, streams SSE deltas, and persists both turns', async () => {
    const res = await fetch(`${baseUrl}/api/chat`, {
      method: 'POST',
      headers: {
        Authorization: 'Bearer token-alice',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        message: 'How do I make a high-stakes career decision without regret?',
      }),
    });

    assert.equal(res.status, 200);
    assert.match(res.headers.get('content-type') ?? '', /text\/event-stream/);

    const raw = await res.text();
    const events = parseSSEPayload(raw);

    assert.equal(events[0]?.event, 'meta');
    const meta = events[0]?.data as { conversationId: string; conversationTitle: string };
    assert.ok(meta.conversationId);
    assert.match(meta.conversationTitle, /How do I make a high-stakes career decision/);

    const deltas = events
      .filter((e) => e.event === 'delta')
      .map((e) => (e.data as { content: string }).content);
    assert.deepEqual(deltas, ['First, ', 'clarify what matters most.']);

    const doneEvent = events.find((e) => e.event === 'done');
    assert.ok(doneEvent);
    const doneData = doneEvent.data as { assistantMessage: MessageDTO };
    assert.equal(doneData.assistantMessage.content, 'First, clarify what matters most.');

    // Verify system prompt and user message were passed to AI client
    assert.equal(capturedMessages[0]?.role, 'system');
    assert.equal(capturedMessages[1]?.role, 'user');

    // Verify conversation is saved and accessible only by Alice
    const bobGet = await fetch(`${baseUrl}/api/conversations/${meta.conversationId}`, {
      headers: { Authorization: 'Bearer token-bob' },
    });
    assert.equal(bobGet.status, 404);

    const aliceGet = await fetch(`${baseUrl}/api/conversations/${meta.conversationId}`, {
      headers: { Authorization: 'Bearer token-alice' },
    });
    assert.equal(aliceGet.status, 200);
    const detail = (await aliceGet.json()) as ConversationWithMessagesDTO;
    assert.equal(detail.messages.length, 2);
    assert.equal(detail.messages[0]?.role, 'user');
    assert.equal(detail.messages[1]?.role, 'assistant');
    assert.equal(detail.messages[1]?.content, 'First, clarify what matters most.');

    // Follow-up turn in existing conversation includes previous context
    const followUp = await fetch(`${baseUrl}/api/chat`, {
      method: 'POST',
      headers: {
        Authorization: 'Bearer token-alice',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        conversationId: meta.conversationId,
        message: 'What questions should I ask myself?',
      }),
    });
    assert.equal(followUp.status, 200);
    await followUp.text();

    assert.equal(capturedMessages.length, 4); // system + 2 prior + 1 new user
  });

  it('emits SSE error event when AI fails mid-stream', async () => {
    shouldThrowMidStream = true;
    try {
      const res = await fetch(`${baseUrl}/api/chat`, {
        method: 'POST',
        headers: {
          Authorization: 'Bearer token-alice',
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ message: 'Trigger mid-stream error' }),
      });

      assert.equal(res.status, 200);
      const events = parseSSEPayload(await res.text());
      const errEvent = events.find((e) => e.event === 'error');
      assert.ok(errEvent);
      assert.match((errEvent.data as { error: string }).error, /AI service encountered an error/);
    } finally {
      shouldThrowMidStream = false;
    }
  });
});
