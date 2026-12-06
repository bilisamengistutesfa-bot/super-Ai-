import type { ChatMessage } from '../types/chat.ts';
import { ApiError, getApiUrl } from './api.ts';

export interface ChatMetaEvent {
  conversationId: string;
  conversationTitle: string;
  userMessage: ChatMessage;
}

export interface ChatDoneEvent {
  conversationId: string;
  conversationTitle: string;
  assistantMessage: ChatMessage;
}

export interface StreamChatHandlers {
  onMeta?: (meta: ChatMetaEvent) => void;
  onDelta?: (delta: string) => void;
  onDone?: (done: ChatDoneEvent) => void;
}

interface ParsedSSEFrame {
  event: string;
  data: string;
}

/**
 * Parses an SSE byte stream into structured { event, data } frames.
 */
export async function* parseSSEFrames(
  body: ReadableStream<Uint8Array>
): AsyncGenerator<ParsedSSEFrame, void, void> {
  const reader = body.getReader();
  const decoder = new TextDecoder('utf-8');
  let buffer = '';

  const parseBlock = (block: string): ParsedSSEFrame | null => {
    let event = 'message';
    const dataLines: string[] = [];

    for (const rawLine of block.split(/\r?\n/)) {
      if (rawLine.startsWith('event:')) {
        event = rawLine.slice(6).trim();
      } else if (rawLine.startsWith('data:')) {
        dataLines.push(rawLine.slice(5).trimStart());
      }
    }

    if (dataLines.length === 0) return null;
    return { event, data: dataLines.join('\n') };
  };

  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;

      buffer += decoder.decode(value, { stream: true }).replace(/\r\n/g, '\n');

      let separatorIndex = buffer.indexOf('\n\n');
      while (separatorIndex !== -1) {
        const block = buffer.slice(0, separatorIndex).trim();
        buffer = buffer.slice(separatorIndex + 2);

        if (block) {
          const parsed = parseBlock(block);
          if (parsed) yield parsed;
        }

        separatorIndex = buffer.indexOf('\n\n');
      }
    }

    const trailing = buffer.trim();
    if (trailing) {
      const parsed = parseBlock(trailing);
      if (parsed) yield parsed;
    }
  } finally {
    reader.releaseLock();
  }
}

export interface StreamChatParams extends StreamChatHandlers {
  token: string;
  message: string;
  conversationId?: string | null;
  signal?: AbortSignal;
}

export async function streamChatResponse({
  token,
  message,
  conversationId,
  signal,
  onMeta,
  onDelta,
  onDone,
}: StreamChatParams): Promise<void> {
  const response = await fetch(getApiUrl('/api/chat'), {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      message,
      ...(conversationId ? { conversationId } : {}),
    }),
    signal,
  });

  if (!response.ok) {
    let errMessage = `Request failed (${response.status})`;
    try {
      const payload = (await response.json()) as { error?: string };
      if (payload.error) errMessage = payload.error;
    } catch {
      // Keep status message fallback
    }
    throw new ApiError(errMessage, response.status);
  }

  if (!response.body) {
    throw new Error('Streaming response body is empty.');
  }

  for await (const frame of parseSSEFrames(response.body)) {
    let parsed: unknown;
    try {
      parsed = JSON.parse(frame.data);
    } catch {
      continue;
    }

    if (frame.event === 'meta') {
      onMeta?.(parsed as ChatMetaEvent);
    } else if (frame.event === 'delta') {
      const content = (parsed as { content?: unknown }).content;
      if (typeof content === 'string' && content.length > 0) {
        onDelta?.(content);
      }
    } else if (frame.event === 'done') {
      onDone?.(parsed as ChatDoneEvent);
    } else if (frame.event === 'error') {
      const errText = (parsed as { error?: unknown }).error;
      throw new Error(
        typeof errText === 'string' && errText
          ? errText
          : 'An error occurred while generating a response.'
      );
    }
  }
}
