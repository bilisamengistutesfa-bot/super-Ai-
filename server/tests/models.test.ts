import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { Types } from 'mongoose';
import { ConversationModel } from '../src/models/Conversation.js';
import { MessageModel } from '../src/models/Message.js';

describe('Mongoose Models Validation', () => {
  it('ConversationModel applies default title and validates required userId', () => {
    const valid = new ConversationModel({ userId: 'user-123' });
    assert.equal(valid.title, 'New Conversation');
    assert.ok(valid.lastMessageAt instanceof Date);
    assert.equal(valid.validateSync(), undefined);

    const missingUser = new ConversationModel({});
    const err = missingUser.validateSync();
    assert.ok(err?.errors.userId);
  });

  it('ConversationModel enforces title length bounds', () => {
    const longTitle = 'a'.repeat(121);
    const doc = new ConversationModel({ userId: 'user-123', title: longTitle });
    const err = doc.validateSync();
    assert.ok(err?.errors.title);
  });

  it('MessageModel validates conversationId, userId, role enum, and content', () => {
    const valid = new MessageModel({
      conversationId: new Types.ObjectId(),
      userId: 'user-123',
      role: 'user',
      content: 'How should I evaluate a hard career decision?',
    });
    assert.equal(valid.validateSync(), undefined);

    const invalidRole = new MessageModel({
      conversationId: new Types.ObjectId(),
      userId: 'user-123',
      role: 'system',
      content: 'Not allowed',
    });
    const roleErr = invalidRole.validateSync();
    assert.ok(roleErr?.errors.role);

    const emptyContent = new MessageModel({
      conversationId: new Types.ObjectId(),
      userId: 'user-123',
      role: 'assistant',
      content: '   ',
    });
    const contentErr = emptyContent.validateSync();
    assert.ok(contentErr?.errors.content);
  });
});
