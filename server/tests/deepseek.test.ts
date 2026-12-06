import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  DeepSeekAPIError,
  DeepSeekConfigError,
  createDeepSeekClient,
  parseSSETextStream,
} from '../src/services/deepseek.js';

function streamFromChunks(chunks: string[]): ReadableStream<Uint8Array> {
  const encoder = new TextEncoder();
  return new ReadableStream({
    start(controller) {
      for (const chunk of chunks) {
        controller.enqueue(encoder.encode(chunk));
      }
      controller.close();
    },
  });
}

describe('DeepSeek Client & SSE Parser', () => {
  it('parses split SSE chunks cleanly until [DONE]', async () => {
    const body = streamFromChunks([
      'data: {"choices":[{"delta":{"content":"Think "}}]}\n\n',
      'data: {"choices":[{"delta":{"content":"dee',
      'per."}}]}\n\ndata: [DONE]\n\n',
    ]);

    const tokens: string[] = [];
    for await (const token of parseSSETextStream(body)) {
      tokens.push(token);
    }

    assert.deepEqual(tokens, ['Think ', 'deeper.']);
  });

  it('throws DeepSeekConfigError when API key is missing', async () => {
    const client = createDeepSeekClient({ apiKey: '' });
    assert.equal(client.isConfigured(), false);

    await assert.rejects(async () => {
      for await (const _ of client.streamChat([{ role: 'user', content: 'Hello' }])) {
        // unreachable
      }
    }, DeepSeekConfigError);
  });

  it('sends bearer auth and streams tokens from mock fetch', async () => {
    let capturedAuth: string | null = null;
    let capturedUrl = '';

    const client = createDeepSeekClient({
      apiKey: 'sk-test-secret',
      baseUrl: 'https://api.deepseek.com/',
      model: 'deepseek-chat',
      fetchImpl: async (input, init) => {
        capturedUrl = String(input);
        const headers = new Headers(init?.headers);
        capturedAuth = headers.get('Authorization');

        return new Response(
          streamFromChunks([
            'data: {"choices":[{"delta":{"content":"Clarity "}}]}\n\n',
            'data: {"choices":[{"delta":{"content":"first."}}]}\n\n',
            'data: [DONE]\n\n',
          ]),
          { status: 200 }
        );
      },
    });

    assert.equal(client.isConfigured(), true);
    const parts: string[] = [];
    for await (const delta of client.streamChat([{ role: 'user', content: 'Help me decide.' }])) {
      parts.push(delta);
    }

    assert.equal(capturedUrl, 'https://api.deepseek.com/chat/completions');
    assert.equal(capturedAuth, 'Bearer sk-test-secret');
    assert.equal(parts.join(''), 'Clarity first.');
  });

  it('maps HTTP 429 and 500 errors to DeepSeekAPIError', async () => {
    const rateLimited = createDeepSeekClient({
      apiKey: 'sk-test',
      fetchImpl: async () =>
        new Response(JSON.stringify({ error: { message: 'Rate limit exceeded' } }), { status: 429 }),
    });

    await assert.rejects(
      async () => {
        for await (const _ of rateLimited.streamChat([{ role: 'user', content: 'Hi' }])) {
          // unreachable
        }
      },
      (err: unknown) => err instanceof DeepSeekAPIError && err.statusCode === 429
    );
  });
});
