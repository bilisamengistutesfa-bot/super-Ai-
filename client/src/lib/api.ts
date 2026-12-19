import type { ChatMessage, Conversation } from '../types/chat.ts';

const API_BASE = (import.meta.env?.VITE_API_BASE_URL ?? '').replace(/\/+$/, '');

export class ApiError extends Error {
  readonly status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

export function getApiUrl(path: string): string {
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  return `${API_BASE}${normalizedPath}`;
}

export async function apiFetch<T>(
  path: string,
  token: string,
  init: RequestInit = {}
): Promise<T> {
  const headers = new Headers(init.headers);
  headers.set('Authorization', `Bearer ${token}`);
  if (init.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  const response = await fetch(getApiUrl(path), {
    ...init,
    headers,
  });

  if (!response.ok) {
    let message = `Request failed (${response.status})`;
    try {
      const payload = (await response.json()) as { error?: string };
      if (payload.error) {
        message = payload.error;
      }
    } catch {
      // Keep status fallback when response is non-JSON
    }
    throw new ApiError(message, response.status);
  }

  return (await response.json()) as T;
}

export async function listConversations(token: string): Promise<Conversation[]> {
  const data = await apiFetch<{ conversations: Conversation[] }>('/api/conversations', token);
  return data.conversations;
}

export async function getConversationDetail(
  token: string,
  conversationId: string
): Promise<{ conversation: Conversation; messages: ChatMessage[] }> {
  return apiFetch<{ conversation: Conversation; messages: ChatMessage[] }>(
    `/api/conversations/${conversationId}`,
    token
  );
}

export async function renameConversation(
  token: string,
  conversationId: string,
  title: string
): Promise<Conversation> {
  const data = await apiFetch<{ conversation: Conversation }>(
    `/api/conversations/${conversationId}`,
    token,
    {
      method: 'PATCH',
      body: JSON.stringify({ title }),
    }
  );
  return data.conversation;
}

export async function deleteConversation(token: string, conversationId: string): Promise<void> {
  await apiFetch<{ deleted: boolean }>(`/api/conversations/${conversationId}`, token, {
    method: 'DELETE',
  });
}
