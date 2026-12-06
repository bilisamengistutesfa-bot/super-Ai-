import { env } from '../config/env.js';

export interface ChatCompletionMessage {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

export interface AIClient {
  isConfigured(): boolean;
  streamChat(messages: ChatCompletionMessage[], signal?: AbortSignal): AsyncIterable<string>;
}

export class DeepSeekConfigError extends Error {
  constructor(message = 'DeepSeek API key is not configured.') {
    super(message);
    this.name = 'DeepSeekConfigError';
  }
}

export class DeepSeekAPIError extends Error {
  readonly statusCode: number;

  constructor(message: string, statusCode = 502) {
    super(message);
    this.name = 'DeepSeekAPIError';
    this.statusCode = statusCode;
  }
}

export function isDeepSeekConfigured(apiKey = env.deepseek.apiKey): boolean {
  return apiKey.trim().length > 0;
}

interface DeepSeekStreamChunk {
  choices?: Array<{
    delta?: {
      content?: string | null;
    };
  }>;
  error?: {
    message?: string;
  };
}

/**
 * Parses an OpenAI/DeepSeek-compatible SSE response stream into text delta chunks.
 */
export async function* parseSSETextStream(
  body: ReadableStream<Uint8Array>
): AsyncGenerator<string, void, void> {
  const reader = body.getReader();
  const decoder = new TextDecoder('utf-8');
  let buffer = '';

  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;

      buffer += decoder.decode(value, { stream: true });

      // Process complete lines while retaining incomplete trailing fragments in buffer
      let newlineIndex = buffer.indexOf('\n');
      while (newlineIndex !== -1) {
        const line = buffer.slice(0, newlineIndex).trim();
        buffer = buffer.slice(newlineIndex + 1);

        if (line.startsWith('data:')) {
          const payload = line.slice(5).trim();
          if (payload === '[DONE]') {
            return;
          }
          if (payload) {
            let parsed: DeepSeekStreamChunk;
            try {
              parsed = JSON.parse(payload) as DeepSeekStreamChunk;
            } catch {
              // Ignore malformed keep-alive or non-JSON SSE data lines
              newlineIndex = buffer.indexOf('\n');
              continue;
            }

            if (parsed.error?.message) {
              throw new DeepSeekAPIError(parsed.error.message, 502);
            }

            const delta = parsed.choices?.[0]?.delta?.content;
            if (typeof delta === 'string' && delta.length > 0) {
              yield delta;
            }
          }
        }

        newlineIndex = buffer.indexOf('\n');
      }
    }
  } finally {
    reader.releaseLock();
  }
}

export interface DeepSeekClientOptions {
  apiKey?: string;
  baseUrl?: string;
  model?: string;
  fetchImpl?: typeof fetch;
}

export function createDeepSeekClient(options: DeepSeekClientOptions = {}): AIClient {
  const apiKey = (options.apiKey ?? env.deepseek.apiKey).trim();
  const baseUrl = (options.baseUrl ?? env.deepseek.baseUrl).replace(/\/+$/, '');
  const model = options.model ?? env.deepseek.model;
  const fetchImpl = options.fetchImpl ?? fetch;

  return {
    isConfigured() {
      return apiKey.length > 0;
    },

    async *streamChat(messages: ChatCompletionMessage[], signal?: AbortSignal): AsyncIterable<string> {
      if (!apiKey) {
        throw new DeepSeekConfigError();
      }

      const response = await fetchImpl(`${baseUrl}/chat/completions`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify({
          model,
          messages,
          stream: true,
          temperature: 0.7,
        }),
        signal,
      });

      if (!response.ok) {
        let detail = `DeepSeek API responded with status ${response.status}`;
        try {
          const errJson = (await response.json()) as { error?: { message?: string } };
          if (errJson.error?.message) {
            detail = errJson.error.message;
          }
        } catch {
          // Use generic status message if error body is not JSON
        }

        const mappedStatus = response.status === 429 ? 429 : 502;
        throw new DeepSeekAPIError(detail, mappedStatus);
      }

      if (!response.body) {
        throw new DeepSeekAPIError('DeepSeek API returned an empty response body.', 502);
      }

      yield* parseSSETextStream(response.body);
    },
  };
}

export const deepSeekClient = createDeepSeekClient();
