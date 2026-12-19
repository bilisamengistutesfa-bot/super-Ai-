import type { Conversation } from '../types/chat.ts';

export interface ConversationGroup {
  label: string;
  items: Conversation[];
}

/**
 * Groups conversations into ChatGPT-style recency buckets relative to `now`.
 */
export function groupConversationsByDate(
  conversations: Conversation[],
  now = new Date()
): ConversationGroup[] {
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const msPerDay = 24 * 60 * 60 * 1000;
  const startOfYesterday = startOfToday - msPerDay;
  const startOf7Days = startOfToday - 7 * msPerDay;
  const startOf30Days = startOfToday - 30 * msPerDay;

  const buckets: Record<string, Conversation[]> = {
    Today: [],
    Yesterday: [],
    'Previous 7 Days': [],
    'Previous 30 Days': [],
    Older: [],
  };

  for (const conv of conversations) {
    const ts = Date.parse(conv.lastMessageAt || conv.updatedAt || conv.createdAt);
    if (Number.isNaN(ts) || ts >= startOfToday) {
      buckets['Today']!.push(conv);
    } else if (ts >= startOfYesterday) {
      buckets['Yesterday']!.push(conv);
    } else if (ts >= startOf7Days) {
      buckets['Previous 7 Days']!.push(conv);
    } else if (ts >= startOf30Days) {
      buckets['Previous 30 Days']!.push(conv);
    } else {
      buckets['Older']!.push(conv);
    }
  }

  return Object.entries(buckets)
    .filter(([, items]) => items.length > 0)
    .map(([label, items]) => ({ label, items }));
}
