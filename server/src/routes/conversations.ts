import { Router, type NextFunction, type Request, type Response } from 'express';
import { Types } from 'mongoose';
import { DatabaseUnavailableError, type ConversationStore } from '../services/conversationStore.js';

const MAX_TITLE_LENGTH = 120;
const DEFAULT_TITLE = 'New Conversation';
const DEFAULT_LIMIT = 50;
const MAX_LIMIT = 100;

function parseTitle(raw: unknown): { ok: true; value: string } | { ok: false; error: string } {
  if (typeof raw !== 'string') {
    return { ok: false, error: 'title must be a string' };
  }

  const trimmed = raw.trim();
  if (!trimmed) {
    return { ok: false, error: 'title cannot be empty' };
  }

  if (trimmed.length > MAX_TITLE_LENGTH) {
    return { ok: false, error: `title cannot exceed ${MAX_TITLE_LENGTH} characters` };
  }

  return { ok: true, value: trimmed };
}

function parseLimit(raw: unknown): number {
  if (typeof raw !== 'string') return DEFAULT_LIMIT;
  const parsed = Number(raw);
  if (!Number.isInteger(parsed) || parsed < 1) return DEFAULT_LIMIT;
  return Math.min(parsed, MAX_LIMIT);
}

function validateConversationId(id: unknown): id is string {
  return typeof id === 'string' && Types.ObjectId.isValid(id);
}

function handleStoreError(err: unknown, res: Response, next: NextFunction): void {
  if (err instanceof DatabaseUnavailableError) {
    res.status(503).json({ error: err.message });
    return;
  }
  next(err);
}

export function createConversationsRouter(store: ConversationStore): Router {
  const router = Router();

  router.get('/', async (req: Request, res: Response, next: NextFunction) => {
    try {
      const userId = req.user!.uid;
      const limit = parseLimit(req.query.limit);
      const conversations = await store.listByUser(userId, limit);
      res.status(200).json({ conversations });
    } catch (err) {
      handleStoreError(err, res, next);
    }
  });

  router.post('/', async (req: Request, res: Response, next: NextFunction) => {
    try {
      const userId = req.user!.uid;
      const rawTitle = (req.body as { title?: unknown } | undefined)?.title;

      let title = DEFAULT_TITLE;
      if (rawTitle !== undefined) {
        const parsed = parseTitle(rawTitle);
        if (!parsed.ok) {
          res.status(400).json({ error: parsed.error });
          return;
        }
        title = parsed.value;
      }

      const conversation = await store.create(userId, title);
      res.status(201).json({ conversation });
    } catch (err) {
      handleStoreError(err, res, next);
    }
  });

  router.get('/:id', async (req: Request, res: Response, next: NextFunction) => {
    try {
      const id = req.params.id;
      if (!validateConversationId(id)) {
        res.status(400).json({ error: 'Invalid conversation id' });
        return;
      }

      const userId = req.user!.uid;
      const result = await store.getById(userId, id);
      if (!result) {
        res.status(404).json({ error: 'Conversation not found' });
        return;
      }

      res.status(200).json(result);
    } catch (err) {
      handleStoreError(err, res, next);
    }
  });

  router.patch('/:id', async (req: Request, res: Response, next: NextFunction) => {
    try {
      const id = req.params.id;
      if (!validateConversationId(id)) {
        res.status(400).json({ error: 'Invalid conversation id' });
        return;
      }

      const rawTitle = (req.body as { title?: unknown } | undefined)?.title;
      const parsed = parseTitle(rawTitle);
      if (!parsed.ok) {
        res.status(400).json({ error: parsed.error });
        return;
      }

      const userId = req.user!.uid;
      const updated = await store.rename(userId, id, parsed.value);
      if (!updated) {
        res.status(404).json({ error: 'Conversation not found' });
        return;
      }

      res.status(200).json({ conversation: updated });
    } catch (err) {
      handleStoreError(err, res, next);
    }
  });

  router.delete('/:id', async (req: Request, res: Response, next: NextFunction) => {
    try {
      const id = req.params.id;
      if (!validateConversationId(id)) {
        res.status(400).json({ error: 'Invalid conversation id' });
        return;
      }

      const userId = req.user!.uid;
      const deleted = await store.delete(userId, id);
      if (!deleted) {
        res.status(404).json({ error: 'Conversation not found' });
        return;
      }

      res.status(200).json({ deleted: true, id });
    } catch (err) {
      handleStoreError(err, res, next);
    }
  });

  return router;
}
