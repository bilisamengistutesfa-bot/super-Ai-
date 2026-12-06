import {
  LogOut,
  MessageSquare,
  Plus,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import type { Conversation } from '../types/chat.ts';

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
  onNewChat: () => void;
  onSelectConversation: (conversationId: string) => void;
  onDeleteConversation: (conversationId: string) => void;
  onLogout: () => void;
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
  onNewChat,
  onSelectConversation,
  onDeleteConversation,
  onLogout,
}: SidebarProps) {
  const displayIdentity = userName || userEmail || 'Super AI User';

  const content = (
    <div className="flex h-full w-72 flex-col border-r border-zinc-800/80 bg-zinc-950/95 text-zinc-100">
      {/* Top Brand & New Chat */}
      <div className="flex items-center justify-between border-b border-zinc-800/60 px-4 py-3.5">
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-xl border border-zinc-800 bg-zinc-900">
            <Sparkles className="h-4 w-4 text-indigo-400" />
          </div>
          <span className="text-sm font-semibold tracking-tight text-zinc-100">Super AI</span>
        </div>

        <button
          type="button"
          onClick={onCloseMobile}
          aria-label="Close navigation menu"
          className="flex h-8 w-8 items-center justify-center rounded-lg text-zinc-400 transition-colors hover:bg-zinc-800/70 hover:text-zinc-100 md:hidden"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="p-3">
        <button
          type="button"
          onClick={() => {
            onNewChat();
            onCloseMobile();
          }}
          className="flex h-10 w-full items-center justify-center gap-2 rounded-xl border border-zinc-700/80 bg-zinc-900/90 px-3 text-sm font-medium text-zinc-100 transition-all hover:border-indigo-500/50 hover:bg-zinc-800/90 active:scale-[0.99]"
        >
          <Plus className="h-4 w-4 text-indigo-400" />
          <span>New Chat</span>
        </button>
      </div>

      {/* Conversation History */}
      <div className="flex-1 overflow-y-auto px-2.5 py-1">
        <p className="px-2.5 pb-2 text-[11px] font-medium tracking-wider text-zinc-500 uppercase">
          Conversations
        </p>

        {loadingConversations ? (
          <div className="space-y-1.5 px-1">
            {[1, 2, 3].map((item) => (
              <div
                key={item}
                className="h-9 w-full animate-pulse rounded-lg bg-zinc-900/80"
              />
            ))}
          </div>
        ) : conversationsError ? (
          <div className="mx-1 rounded-xl border border-zinc-800 bg-zinc-900/50 p-3 text-xs leading-relaxed text-zinc-400">
            {conversationsError}
          </div>
        ) : conversations.length === 0 ? (
          <div className="px-2.5 py-4 text-xs leading-relaxed text-zinc-500">
            No conversations yet. Start a thoughtful discussion above.
          </div>
        ) : (
          <ul className="space-y-1">
            {conversations.map((conv) => {
              const isActive = conv.id === activeConversationId;
              return (
                <li key={conv.id} className="group relative flex items-center">
                  <button
                    type="button"
                    onClick={() => {
                      onSelectConversation(conv.id);
                      onCloseMobile();
                    }}
                    className={`flex w-full items-center gap-2.5 rounded-xl py-2.5 pr-9 pl-2.5 text-left text-sm transition-colors ${
                      isActive
                        ? 'bg-zinc-800/90 font-medium text-zinc-50'
                        : 'text-zinc-400 hover:bg-zinc-900/90 hover:text-zinc-200'
                    }`}
                  >
                    <MessageSquare className="h-4 w-4 shrink-0 text-zinc-500" />
                    <span className="truncate">{conv.title}</span>
                  </button>

                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onDeleteConversation(conv.id);
                    }}
                    aria-label={`Delete ${conv.title}`}
                    className="absolute right-1.5 flex h-7 w-7 items-center justify-center rounded-lg text-zinc-500 opacity-100 transition-all hover:bg-zinc-700/70 hover:text-rose-400 md:opacity-0 md:group-hover:opacity-100"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      {/* User Account Footer */}
      <div className="border-t border-zinc-800/70 p-3">
        <div className="flex items-center justify-between gap-2 rounded-xl bg-zinc-900/60 px-3 py-2.5">
          <div className="min-w-0">
            <p className="truncate text-xs font-medium text-zinc-200">{displayIdentity}</p>
            {userName && userEmail && (
              <p className="truncate text-[11px] text-zinc-500">{userEmail}</p>
            )}
          </div>

          <button
            type="button"
            onClick={onLogout}
            title="Sign out"
            aria-label="Sign out"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-zinc-400 transition-colors hover:bg-zinc-800 hover:text-zinc-100"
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
          className={`absolute inset-0 bg-black/65 backdrop-blur-xs transition-opacity duration-200 ${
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
