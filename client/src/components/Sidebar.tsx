import {
  Check,
  LogOut,
  PanelLeftClose,
  Pencil,
  Search,
  SquarePen,
  Trash2,
  X,
} from 'lucide-react';
import { useMemo, useState, type FormEvent } from 'react';
import { groupConversationsByDate } from '../lib/groupConversations.ts';
import type { Conversation } from '../types/chat.ts';
import { BrandLogo } from './BrandLogo.tsx';

interface SidebarProps {
  conversations: Conversation[];
  activeConversationId: string | null;
  loadingConversations: boolean;
  conversationsError: string | null;
  userEmail: string | null;
  userName: string | null;
  isMobileOpen: boolean;
  isDesktopCollapsed: boolean;
  onCloseMobile: () => void;
  onCollapseDesktop: () => void;
  onNewChat: () => void;
  onSelectConversation: (conversationId: string) => void;
  onRenameConversation: (conversationId: string, title: string) => Promise<void>;
  onDeleteConversation: (conversationId: string) => void;
  onLogout: () => void;
}

function getInitials(name: string | null, email: string | null): string {
  const source = (name || email || 'S').trim();
  const parts = source.split(/\s+/);
  if (parts.length >= 2 && parts[0]?.[0] && parts[1]?.[0]) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }
  return source.slice(0, 2).toUpperCase();
}

export function Sidebar({
  conversations,
  activeConversationId,
  loadingConversations,
  conversationsError,
  userEmail,
  userName,
  isMobileOpen,
  isDesktopCollapsed,
  onCloseMobile,
  onCollapseDesktop,
  onNewChat,
  onSelectConversation,
  onRenameConversation,
  onDeleteConversation,
  onLogout,
}: SidebarProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingTitle, setEditingTitle] = useState('');
  const [savingId, setSavingId] = useState<string | null>(null);

  const displayIdentity = userName || userEmail || 'Super AI User';
  const initials = getInitials(userName, userEmail);

  const filteredConversations = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return conversations;
    return conversations.filter((conv) => conv.title.toLowerCase().includes(q));
  }, [conversations, searchQuery]);

  const groupedConversations = useMemo(
    () => groupConversationsByDate(filteredConversations),
    [filteredConversations]
  );

  function startEditing(conv: Conversation) {
    setEditingId(conv.id);
    setEditingTitle(conv.title);
  }

  function cancelEditing() {
    setEditingId(null);
    setEditingTitle('');
  }

  async function submitRename(e: FormEvent, conv: Conversation) {
    e.preventDefault();
    const trimmed = editingTitle.trim();
    if (!trimmed || trimmed === conv.title) {
      cancelEditing();
      return;
    }

    setSavingId(conv.id);
    try {
      await onRenameConversation(conv.id, trimmed);
      cancelEditing();
    } finally {
      setSavingId(null);
    }
  }

  const content = (
    <div className="flex h-full w-72 flex-col border-r border-white/8 bg-[#171717] text-[#ececec]">
      {/* Top Bar (ChatGPT-style collapse + new chat controls) */}
      <div className="flex h-14 shrink-0 items-center justify-between px-3">
        <button
          type="button"
          onClick={() => {
            onNewChat();
            onCloseMobile();
          }}
          className="flex items-center gap-2.5 rounded-lg px-2 py-1.5 text-sm font-semibold tracking-tight text-white transition-colors hover:bg-white/6"
        >
          <BrandLogo size="sm" />
          <span>Super AI</span>
        </button>

        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => {
              onNewChat();
              onCloseMobile();
            }}
            title="New chat"
            aria-label="New chat"
            className="flex h-9 w-9 items-center justify-center rounded-lg text-neutral-400 transition-colors hover:bg-white/8 hover:text-white"
          >
            <SquarePen className="h-4 w-4" />
          </button>

          <button
            type="button"
            onClick={onCollapseDesktop}
            title="Close sidebar"
            aria-label="Close sidebar"
            className="hidden h-9 w-9 items-center justify-center rounded-lg text-neutral-400 transition-colors hover:bg-white/8 hover:text-white md:flex"
          >
            <PanelLeftClose className="h-4 w-4" />
          </button>

          <button
            type="button"
            onClick={onCloseMobile}
            aria-label="Close navigation menu"
            className="flex h-9 w-9 items-center justify-center rounded-lg text-neutral-400 transition-colors hover:bg-white/8 hover:text-white md:hidden"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* New Chat & Search */}
      <div className="space-y-2 px-2.5 pb-2">
        <button
          type="button"
          onClick={() => {
            onNewChat();
            onCloseMobile();
          }}
          className="flex h-10 w-full items-center gap-2.5 rounded-lg px-2.5 text-sm font-medium text-neutral-200 transition-colors hover:bg-white/6"
        >
          <SquarePen className="h-4 w-4 text-neutral-400" />
          <span>New chat</span>
        </button>

        {conversations.length > 0 && (
          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-neutral-500" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search chats…"
              aria-label="Search chats"
              className="h-9 w-full rounded-lg border border-white/8 bg-[#212121]/80 pr-7 pl-8 text-xs text-neutral-200 placeholder-neutral-500 transition-colors focus:border-white/25 focus:outline-none"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="Clear search"
                className="absolute top-1/2 right-1.5 -translate-y-1/2 rounded p-0.5 text-neutral-500 hover:text-neutral-300"
              >
                <X className="h-3 w-3" />
              </button>
            )}
          </div>
        )}
      </div>

      {/* Date-grouped Conversation History */}
      <div className="flex-1 overflow-y-auto px-2 py-1">
        {loadingConversations ? (
          <div className="space-y-1.5 px-1.5 pt-2">
            {[1, 2, 3, 4].map((item) => (
              <div key={item} className="h-9 w-full animate-pulse rounded-lg bg-white/5" />
            ))}
          </div>
        ) : conversationsError ? (
          <div className="mx-1.5 mt-2 rounded-xl border border-white/10 bg-[#212121] p-3 text-xs leading-relaxed text-neutral-400">
            {conversationsError}
          </div>
        ) : conversations.length === 0 ? (
          <div className="px-3 py-6 text-xs leading-relaxed text-neutral-500">
            Your conversation history will appear here.
          </div>
        ) : groupedConversations.length === 0 ? (
          <div className="px-3 py-6 text-xs text-neutral-500">No matching chats.</div>
        ) : (
          <div className="space-y-4 py-1">
            {groupedConversations.map((group) => (
              <div key={group.label}>
                <p className="px-2.5 pb-1 text-[11px] font-medium text-neutral-500">
                  {group.label}
                </p>
                <ul className="space-y-0.5">
                  {group.items.map((conv) => {
                    const isActive = conv.id === activeConversationId;
                    const isEditing = editingId === conv.id;

                    if (isEditing) {
                      return (
                        <li key={conv.id} className="px-1">
                          <form
                            onSubmit={(e) => void submitRename(e, conv)}
                            className="flex items-center gap-1 rounded-lg border border-white/20 bg-[#2a2a2a] px-2 py-1"
                          >
                            <input
                              type="text"
                              autoFocus
                              value={editingTitle}
                              onChange={(e) => setEditingTitle(e.target.value)}
                              onKeyDown={(e) => {
                                if (e.key === 'Escape') cancelEditing();
                              }}
                              disabled={savingId === conv.id}
                              aria-label="Rename conversation"
                              className="min-w-0 flex-1 bg-transparent text-xs text-white focus:outline-none"
                            />
                            <button
                              type="submit"
                              disabled={savingId === conv.id}
                              aria-label="Save title"
                              className="rounded p-1 text-neutral-300 hover:bg-white/10 hover:text-white"
                            >
                              <Check className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={cancelEditing}
                              aria-label="Cancel rename"
                              className="rounded p-1 text-neutral-400 hover:bg-white/10 hover:text-white"
                            >
                              <X className="h-3.5 w-3.5" />
                            </button>
                          </form>
                        </li>
                      );
                    }

                    return (
                      <li key={conv.id} className="group relative flex items-center">
                        <button
                          type="button"
                          onClick={() => {
                            onSelectConversation(conv.id);
                            onCloseMobile();
                          }}
                          className={`w-full truncate rounded-lg py-2 pr-14 pl-2.5 text-left text-[13.5px] transition-colors ${
                            isActive
                              ? 'bg-[#2a2a2a] font-medium text-white'
                              : 'text-neutral-300 hover:bg-white/6 hover:text-white'
                          }`}
                        >
                          {conv.title}
                        </button>

                        <div
                          className={`absolute right-1 flex items-center gap-0.5 transition-opacity ${
                            isActive
                              ? 'opacity-100'
                              : 'opacity-100 md:opacity-0 md:group-hover:opacity-100'
                          }`}
                        >
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              startEditing(conv);
                            }}
                            aria-label={`Rename ${conv.title}`}
                            title="Rename"
                            className="flex h-7 w-7 items-center justify-center rounded-md text-neutral-400 transition-colors hover:bg-white/10 hover:text-white"
                          >
                            <Pencil className="h-3 w-3" />
                          </button>

                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onDeleteConversation(conv.id);
                            }}
                            aria-label={`Delete ${conv.title}`}
                            title="Delete"
                            className="flex h-7 w-7 items-center justify-center rounded-md text-neutral-400 transition-colors hover:bg-white/10 hover:text-rose-400"
                          >
                            <Trash2 className="h-3 w-3" />
                          </button>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* User Account Footer (ChatGPT avatar row) */}
      <div className="border-t border-white/8 p-2.5">
        <div className="flex items-center justify-between gap-2 rounded-xl px-2 py-2 transition-colors hover:bg-white/6">
          <div className="flex min-w-0 items-center gap-2.5">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-neutral-700 text-xs font-semibold text-white">
              {initials}
            </div>
            <div className="min-w-0">
              <p className="truncate text-xs font-medium text-neutral-100">{displayIdentity}</p>
              {userName && userEmail && (
                <p className="truncate text-[11px] text-neutral-400">{userEmail}</p>
              )}
            </div>
          </div>

          <button
            type="button"
            onClick={onLogout}
            title="Log out"
            aria-label="Log out"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-neutral-400 transition-colors hover:bg-white/10 hover:text-white"
          >
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop Collapsible Sidebar */}
      <aside
        className={`hidden shrink-0 transition-all duration-200 md:block ${
          isDesktopCollapsed ? 'w-0 overflow-hidden' : 'w-72'
        }`}
      >
        {content}
      </aside>

      {/* Mobile Drawer Overlay */}
      <div
        className={`fixed inset-0 z-40 md:hidden ${
          isMobileOpen ? 'pointer-events-auto' : 'pointer-events-none'
        }`}
        aria-hidden={!isMobileOpen}
      >
        <div
          onClick={onCloseMobile}
          className={`absolute inset-0 bg-black/60 backdrop-blur-xs transition-opacity duration-200 ${
            isMobileOpen ? 'opacity-100' : 'opacity-0'
          }`}
        />
        <div
          className={`relative z-10 h-full w-72 max-w-[85vw] transition-transform duration-200 ease-out ${
            isMobileOpen ? 'translate-x-0' : '-translate-x-full'
          }`}
        >
          {content}
        </div>
      </div>
    </>
  );
}
