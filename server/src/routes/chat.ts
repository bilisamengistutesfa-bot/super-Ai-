import { Router, type NextFunction, type Request, type Response } from 'express';
import { Types } from 'mongoose';
import {
  DEFAULT_CONVERSATION_TITLE,
  DatabaseUnavailableError,
  deriveConversationTitle,
  type ConversationDTO,
  type ConversationStore,
} from '../services/conversationStore.js';
import {
  DeepSeekAPIError,
  DeepSeekConfigError,
  type AIClient,
  type ChatCompletionMessage,
} from '../services/deepseek.js';
import { SUPER_AI_SYSTEM_PROMPT } from '../services/superAiPrompt.js';

const MAX_MESSAGE_LENGTH = 16000;
const CONTEXT_MESSAGE_LIMIT = 20;

interface ChatRequestBody {
  conversationId?: unknown;
  message?: unknown;
}

function writeSSE(res: Response, event: string, data: unknown): void {
  if (res.writableEnded) return;
  res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
}

function validateMessage(raw: unknown): { ok: true; value: string } | { ok: false; error: string } {
  if (typeof raw !== 'string') {
    return { ok: false, error: 'message must be a string' };
  }
  const trimmed = raw.trim();
  if (!trimmed) {
    return { ok: false, error: 'message cannot be empty' };
  }
  if (trimmed.length > MAX_MESSAGE_LENGTH) {
    return { ok: false, error: `message cannot exceed ${MAX_MESSAGE_LENGTH} characters` };
  }
  return { ok: true, value: trimmed };
}

export function createChatRouter(store: ConversationStore, aiClient: AIClient): Router {
  const router = Router();

  router.post('/', async (req: Request, res: Response, next: NextFunction) => {
    const userId = req.user!.uid;
    const body = (req.body ?? {}) as ChatRequestBody;

    const parsedMessage = validateMessage(body.message);
    if (!parsedMessage.ok) {
      res.status(400).json({ error: parsedMessage.error });
      return;
    }

    if (
      body.conversationId !== undefined &&
      (typeof body.conversationId !== 'string' || !Types.ObjectId.isValid(body.conversationId))
    ) {
      res.status(400).json({ error: 'Invalid conversationId' });
      return;
    }

    if (!aiClient.isConfigured()) {
      res.status(503).json({ error: 'AI service is not configured. Set DEEPSEEK_API_KEY.' });
      return;
    }

    let conversation: ConversationDTO;
    let recentMessages: ChatCompletionMessage[] = [];

    try {
      if (typeof body.conversationId === 'string') {
        const existing = await store.getById(userId, body.conversationId);
        if (!existing) {
          res.status(404).json({ error: 'Conversation not found' });
          return;
        }
        conversation = existing.conversation;

        if (
          conversation.title === DEFAULT_CONVERSATION_TITLE &&
          existing.messages.length === 0
        ) {
          const retitled = await store.updateTitleIfDefault(
            userId,
            conversation.id,
            deriveConversationTitle(parsedMessage.value)
          );
          if (retitled) {
            conversation = retitled;
          }
        }
      } else {
        conversation = await store.create(userId, deriveConversationTitle(parsedMessage.value));
      }

      const userMessage = await store.appendMessage(
        userId,
        conversation.id,
        'user',
        parsedMessage.value
      );

      if (!userMessage) {
        res.status(404).json({ error: 'Conversation not found' });
        return;
      }

      const history = await store.getRecentMessages(
        userId,
        conversation.id,
        CONTEXT_MESSAGE_LIMIT
      );

      recentMessages = [
        { role: 'system', content: SUPER_AI_SYSTEM_PROMPT },
        ...history.map((m) => ({ role: m.role, content: m.content })),
      ];

      // Begin SSE response stream
      res.status(200);
      res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
      res.setHeader('Cache-Control', 'no-cache, no-transform');
      res.setHeader('Connection', 'keep-alive');
      res.setHeader('X-Accel-Buffering', 'no');
      res.flushHeaders?.();

      writeSSE(res, 'meta', {
        conversationId: conversation.id,
        conversationTitle: conversation.title,
        userMessage,
      });

      const abortController = new AbortController();
      res.on('close', () => {
        if (!res.writableEnded) {
          abortController.abort();
        }
      });

      let assistantContent = '';
      try {
        for await (const delta of aiClient.streamChat(recentMessages, abortController.signal)) {
          assistantContent += delta;
          writeSSE(res, 'delta', { content: delta });
        }

        if (abortController.signal.aborted) {
          return;
        }

        const finalContent = assistantContent.trim();
        if (!finalContent) {
          writeSSE(res, 'error', {
            error: 'Super AI returned an empty response. Please try again.',
          });
          res.end();
          return;
        }

        const assistantMessage = await store.appendMessage(
          userId,
          conversation.id,
          'assistant',
          finalContent
        );

        writeSSE(res, 'done', {
          conversationId: conversation.id,
          conversationTitle: conversation.title,
          assistantMessage,
        });
        res.end();
      } catch (streamErr) {
        if (abortController.signal.aborted) {
          return;
        }

        let safeMessage = 'Failed to generate AI response. Please try again.';
        if (streamErr instanceof DeepSeekConfigError) {
          safeMessage = 'AI service is not configured.';
        } else if (streamErr instanceof DeepSeekAPIError) {
          safeMessage =
            streamErr.statusCode === 429
              ? 'AI rate limit reached. Please wait a moment and try again.'
              : 'AI service encountered an error. Please try again.';
        }

        writeSSE(res, 'error', { error: safeMessage });
        res.end();
      }
    } catch (err) {
      if (err instanceof DatabaseUnavailableError) {
        if (!res.headersSent) {
          res.status(503).json({ error: err.message });
        } else {
          writeSSE(res, 'error', { error: err.message });
          res.end();
        }
        return;
      }
      if (!res.headersSent) {
        next(err);
      } else {
        writeSSE(res, 'error', { error: 'Internal server error' });
        res.end();
      }
    }
  });

  return router;
}
