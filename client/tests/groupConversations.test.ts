import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { groupConversationsByDate } from '../src/lib/groupConversations.ts';
import type { Conversation } from '../src/types/chat.ts';

function makeConv(id: string, iso: string): Conversation {
  return {
    id,
    userId: 'user-1',
    title: `Chat ${id}`,
    lastMessageAt: iso,
    createdAt: iso,
    updatedAt: iso,
  };
}

describe('groupConversationsByDate', () => {
  it('groups conversations into Today, Yesterday, Previous 7 Days, Previous 30 Days, and Older', () => {
    const now = new Date(2026, 11, 19, 15, 0, 0);
    const items: Conversation[] = [
      makeConv('today', new Date(2026, 11, 19, 10, 0, 0).toISOString()),
      makeConv('yesterday', new Date(2026, 11, 18, 12, 0, 0).toISOString()),
      makeConv('week', new Date(2026, 11, 14, 12, 0, 0).toISOString()),
      makeConv('month', new Date(2026, 11, 1, 12, 0, 0).toISOString()),
      makeConv('old', new Date(2026, 9, 1, 12, 0, 0).toISOString()),
    ];

    const groups = groupConversationsByDate(items, now);
    assert.deepEqual(
      groups.map((g) => ({ label: g.label, ids: g.items.map((i) => i.id) })),
      [
        { label: 'Today', ids: ['today'] },
        { label: 'Yesterday', ids: ['yesterday'] },
        { label: 'Previous 7 Days', ids: ['week'] },
        { label: 'Previous 30 Days', ids: ['month'] },
        { label: 'Older', ids: ['old'] },
      ]
    );
  });

  it('omits empty buckets', () => {
    const now = new Date(2026, 11, 19, 15, 0, 0);
    const groups = groupConversationsByDate(
      [makeConv('today', new Date(2026, 11, 19, 9, 0, 0).toISOString())],
      now
    );

    assert.equal(groups.length, 1);
    assert.equal(groups[0]?.label, 'Today');
  });
});
