import { Types } from 'mongoose';
import { isDatabaseConnected } from '../config/db.js';
import { ConversationModel } from '../models/Conversation.js';
import { MessageModel, type MessageRole } from '../models/Message.js';

export interface ConversationDTO {
  id: string;
  userId: string;
  title: string;
  lastMessageAt: string;
  createdAt: string;
  updatedAt: string;
}

export interface MessageDTO {
  id: string;
  conversationId: string;
  userId: string;
  role: MessageRole;
  content: string;
  createdAt: string;
}

export interface ConversationWithMessagesDTO {
  conversation: ConversationDTO;
  messages: MessageDTO[];
}

export const DEFAULT_CONVERSATION_TITLE = 'New Conversation';

/**
 * Derives a clean, concise conversation title from the user's opening prompt.
 */
export function deriveConversationTitle(firstMessage: string, maxLength = 60): string {
  const normalized = firstMessage.replace(/\s+/g, ' ').trim();
  if (!normalized) return DEFAULT_CONVERSATION_TITLE;
  if (normalized.length <= maxLength) return normalized;

  const sliced = normalized.slice(0, maxLength);
  const lastSpace = sliced.lastIndexOf(' ');
  const base = lastSpace > 20 ? sliced.slice(0, lastSpace) : sliced;
  return `${base.trimEnd()}…`;
}

export interface ConversationStore {
  listByUser(userId: string, limit: number): Promise<ConversationDTO[]>;
  create(userId: string, title: string): Promise<ConversationDTO>;
  getById(userId: string, conversationId: string): Promise<ConversationWithMessagesDTO | null>;
  rename(userId: string, conversationId: string, title: string): Promise<ConversationDTO | null>;
  delete(userId: string, conversationId: string): Promise<boolean>;
  appendMessage(
    userId: string,
    conversationId: string,
    role: MessageRole,
    content: string
  ): Promise<MessageDTO | null>;
  updateTitleIfDefault(
    userId: string,
    conversationId: string,
    title: string
  ): Promise<ConversationDTO | null>;
  getRecentMessages(userId: string, conversationId: string, limit: number): Promise<MessageDTO[]>;
}

export class DatabaseUnavailableError extends Error {
  constructor(message = 'Database connection is not available.') {
    super(message);
    this.name = 'DatabaseUnavailableError';
  }
}

function assertDbReady(): void {
  if (!isDatabaseConnected()) {
    throw new DatabaseUnavailableError();
  }
}

function toConversationDTO(doc: {
  _id: Types.ObjectId;
  userId: string;
  title: string;
  lastMessageAt: Date;
  createdAt: Date;
  updatedAt: Date;
}): ConversationDTO {
  return {
    id: doc._id.toString(),
    userId: doc.userId,
    title: doc.title,
    lastMessageAt: doc.lastMessageAt.toISOString(),
    createdAt: doc.createdAt.toISOString(),
    updatedAt: doc.updatedAt.toISOString(),
  };
}

function toMessageDTO(doc: {
  _id: Types.ObjectId;
  conversationId: Types.ObjectId;
  userId: string;
  role: MessageRole;
  content: string;
  createdAt: Date;
}): MessageDTO {
  return {
    id: doc._id.toString(),
    conversationId: doc.conversationId.toString(),
    userId: doc.userId,
    role: doc.role,
    content: doc.content,
    createdAt: doc.createdAt.toISOString(),
  };
}

export class MongooseConversationStore implements ConversationStore {
  async listByUser(userId: string, limit: number): Promise<ConversationDTO[]> {
    assertDbReady();
    const docs = await ConversationModel.find({ userId })
      .sort({ lastMessageAt: -1 })
      .limit(limit)
      .lean();

    return docs.map(toConversationDTO);
  }

  async create(userId: string, title: string): Promise<ConversationDTO> {
    assertDbReady();
    const doc = await ConversationModel.create({
      userId,
      title,
      lastMessageAt: new Date(),
    });

    return toConversationDTO(doc);
  }

  async getById(userId: string, conversationId: string): Promise<ConversationWithMessagesDTO | null> {
    assertDbReady();
    const conversation = await ConversationModel.findOne({
      _id: conversationId,
      userId,
    }).lean();

    if (!conversation) {
      return null;
    }

    const messages = await MessageModel.find({
      conversationId: conversation._id,
      userId,
    })
      .sort({ createdAt: 1 })
      .lean();

    return {
      conversation: toConversationDTO(conversation),
      messages: messages.map(toMessageDTO),
    };
  }

  async rename(userId: string, conversationId: string, title: string): Promise<ConversationDTO | null> {
    assertDbReady();
    const updated = await ConversationModel.findOneAndUpdate(
      { _id: conversationId, userId },
      { $set: { title } },
      { new: true, runValidators: true }
    ).lean();

    return updated ? toConversationDTO(updated) : null;
  }

  async delete(userId: string, conversationId: string): Promise<boolean> {
    assertDbReady();
    const deleted = await ConversationModel.findOneAndDelete({
      _id: conversationId,
      userId,
    }).lean();

    if (!deleted) {
      return false;
    }

    await MessageModel.deleteMany({
      conversationId: deleted._id,
      userId,
    });

    return true;
  }

  async appendMessage(
    userId: string,
    conversationId: string,
    role: MessageRole,
    content: string
  ): Promise<MessageDTO | null> {
    assertDbReady();
    const now = new Date();
    const conversation = await ConversationModel.findOneAndUpdate(
      { _id: conversationId, userId },
      { $set: { lastMessageAt: now } },
      { new: true }
    ).lean();

    if (!conversation) {
      return null;
    }

    const created = await MessageModel.create({
      conversationId: conversation._id,
      userId,
      role,
      content,
    });

    return toMessageDTO(created);
  }

  async updateTitleIfDefault(
    userId: string,
    conversationId: string,
    title: string
  ): Promise<ConversationDTO | null> {
    assertDbReady();
    const updated = await ConversationModel.findOneAndUpdate(
      { _id: conversationId, userId, title: DEFAULT_CONVERSATION_TITLE },
      { $set: { title } },
      { new: true, runValidators: true }
    ).lean();

    return updated ? toConversationDTO(updated) : null;
  }

  async getRecentMessages(
    userId: string,
    conversationId: string,
    limit: number
  ): Promise<MessageDTO[]> {
    assertDbReady();
    const docs = await MessageModel.find({
      conversationId,
      userId,
    })
      .sort({ createdAt: -1 })
      .limit(limit)
      .lean();

    return docs.reverse().map(toMessageDTO);
  }
}
