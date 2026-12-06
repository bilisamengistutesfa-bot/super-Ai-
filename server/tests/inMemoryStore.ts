import { Types } from 'mongoose';
import type { MessageRole } from '../src/models/Message.js';
import {
  DEFAULT_CONVERSATION_TITLE,
  DatabaseUnavailableError,
  type ConversationDTO,
  type ConversationStore,
  type ConversationWithMessagesDTO,
  type MessageDTO,
} from '../src/services/conversationStore.js';

export class InMemoryConversationStore implements ConversationStore {
  conversations = new Map<string, ConversationDTO>();
  messages = new Map<string, MessageDTO[]>();
  simulateDbDown = false;

  private checkReady() {
    if (this.simulateDbDown) {
      throw new DatabaseUnavailableError();
    }
  }

  async listByUser(userId: string, limit: number): Promise<ConversationDTO[]> {
    this.checkReady();
    return [...this.conversations.values()]
      .filter((c) => c.userId === userId)
      .sort((a, b) => Date.parse(b.lastMessageAt) - Date.parse(a.lastMessageAt))
      .slice(0, limit);
  }

  async create(userId: string, title: string): Promise<ConversationDTO> {
    this.checkReady();
    const now = new Date().toISOString();
    const conv: ConversationDTO = {
      id: new Types.ObjectId().toString(),
      userId,
      title,
      lastMessageAt: now,
      createdAt: now,
      updatedAt: now,
    };
    this.conversations.set(conv.id, conv);
    this.messages.set(conv.id, []);
    return conv;
  }

  async getById(userId: string, conversationId: string): Promise<ConversationWithMessagesDTO | null> {
    this.checkReady();
    const conv = this.conversations.get(conversationId);
    if (!conv || conv.userId !== userId) {
      return null;
    }
    return {
      conversation: conv,
      messages: [...(this.messages.get(conversationId) ?? [])],
    };
  }

  async rename(userId: string, conversationId: string, title: string): Promise<ConversationDTO | null> {
    this.checkReady();
    const conv = this.conversations.get(conversationId);
    if (!conv || conv.userId !== userId) {
      return null;
    }
    const updated: ConversationDTO = {
      ...conv,
      title,
      updatedAt: new Date().toISOString(),
    };
    this.conversations.set(conversationId, updated);
    return updated;
  }

  async delete(userId: string, conversationId: string): Promise<boolean> {
    this.checkReady();
    const conv = this.conversations.get(conversationId);
    if (!conv || conv.userId !== userId) {
      return false;
    }
    this.conversations.delete(conversationId);
    this.messages.delete(conversationId);
    return true;
  }

  async appendMessage(
    userId: string,
    conversationId: string,
    role: MessageRole,
    content: string
  ): Promise<MessageDTO | null> {
    this.checkReady();
    const conv = this.conversations.get(conversationId);
    if (!conv || conv.userId !== userId) {
      return null;
    }

    const now = new Date().toISOString();
    const msg: MessageDTO = {
      id: new Types.ObjectId().toString(),
      conversationId,
      userId,
      role,
      content,
      createdAt: now,
    };

    const list = this.messages.get(conversationId) ?? [];
    list.push(msg);
    this.messages.set(conversationId, list);
    this.conversations.set(conversationId, { ...conv, lastMessageAt: now, updatedAt: now });

    return msg;
  }

  async updateTitleIfDefault(
    userId: string,
    conversationId: string,
    title: string
  ): Promise<ConversationDTO | null> {
    this.checkReady();
    const conv = this.conversations.get(conversationId);
    if (!conv || conv.userId !== userId || conv.title !== DEFAULT_CONVERSATION_TITLE) {
      return null;
    }

    const updated: ConversationDTO = {
      ...conv,
      title,
      updatedAt: new Date().toISOString(),
    };
    this.conversations.set(conversationId, updated);
    return updated;
  }

  async getRecentMessages(
    userId: string,
    conversationId: string,
    limit: number
  ): Promise<MessageDTO[]> {
    this.checkReady();
    const conv = this.conversations.get(conversationId);
    if (!conv || conv.userId !== userId) {
      return [];
    }

    const all = this.messages.get(conversationId) ?? [];
    return all.slice(-limit);
  }
}
