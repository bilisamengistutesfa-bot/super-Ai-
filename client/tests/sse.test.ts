import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { parseSSEFrames } from '../src/lib/sse.ts';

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

describe('Client SSE Frame Parser', () => {
  it('parses meta, split delta, and done events across chunk boundaries', async () => {
    const body = streamFromChunks([
      'event: meta\ndata: {"conversationId":"c1","conversationTitle":"Clarity"}\n\n',
      'event: delta\ndata: {"content":"Think "}\n\nevent: del',
      'ta\ndata: {"content":"deeper."}\n\n',
      'event: done\ndata: {"conversationId":"c1"}\n\n',
    ]);

    const frames = [];
    for await (const frame of parseSSEFrames(body)) {
      frames.push(frame);
    }

    assert.equal(frames.length, 4);
    assert.equal(frames[0]?.event, 'meta');
    assert.equal(frames[1]?.event, 'delta');
    assert.equal(frames[2]?.event, 'delta');
    assert.equal(frames[3]?.event, 'done');
    assert.deepEqual(JSON.parse(frames[1]!.data), { content: 'Think ' });
    assert.deepEqual(JSON.parse(frames[2]!.data), { content: 'deeper.' });
  });
});
