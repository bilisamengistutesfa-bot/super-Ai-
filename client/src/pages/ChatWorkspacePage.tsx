import {
  AlertCircle,
  ArrowDown,
  Loader2,
  Menu,
  PanelLeftOpen,
  SquarePen,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ChatInput } from '../components/ChatInput.tsx';
import { EmptyChatState } from '../components/EmptyChatState.tsx';
import { MessageBubble } from '../components/MessageBubble.tsx';
import { Sidebar } from '../components/Sidebar.tsx';
import { useAuth } from '../context/AuthContext.tsx';
import {
  deleteConversation,
  getConversationDetail,
  listConversations,
  renameConversation,
} from '../lib/api.ts';
import { streamChatResponse } from '../lib/sse.ts';
import type { ChatMessage, Conversation } from '../types/chat.ts';

export function ChatWorkspacePage() {
  const { user, logout, getIdToken } = useAuth();
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [activeConversationId, setActiveConversationId] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [draft, setDraft] = useState('');

  const [loadingConversations, setLoadingConversations] = useState(true);
  const [loadingMessages, setLoadingMessages] = useState(false);
  const [isStreaming, setIsStreaming] = useState(false);
  const [streamingMessageId, setStreamingMessageId] = useState<string | null>(null);

  const [conversationsError, setConversationsError] = useState<string | null>(null);
  const [chatError, setChatError] = useState<string | null>(null);

  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);
  const [isDesktopSidebarCollapsed, setIsDesktopSidebarCollapsed] = useState(false);
  const [showScrollToBottom, setShowScrollToBottom] = useState(false);

  const abortControllerRef = useRef<AbortController | null>(null);
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const shouldStickToBottomRef = useRef(true);

  const scrollToBottom = useCallback((behavior: ScrollBehavior = 'auto') => {
    const el = scrollContainerRef.current;
    if (!el) return;
    el.scrollTo({ top: el.scrollHeight, behavior });
    shouldStickToBottomRef.current = true;
    setShowScrollToBottom(false);
  }, []);

  const loadConversations = useCallback(async () => {
    setLoadingConversations(true);
    setConversationsError(null);
    try {
      const token = await getIdToken();
      const list = await listConversations(token);
      setConversations(list);
    } catch (err) {
      setConversationsError(
        err instanceof Error ? err.message : 'Unable to load conversation history.'
      );
    } finally {
      setLoadingConversations(false);
    }
  }, [getIdToken]);

  useEffect(() => {
    void loadConversations();
  }, [loadConversations]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsMobileSidebarOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  useEffect(() => {
    return () => {
      abortControllerRef.current?.abort();
    };
  }, []);

  useEffect(() => {
    if (shouldStickToBottomRef.current) {
      scrollToBottom('auto');
    }
  }, [messages, scrollToBottom]);

  function handleScrollContainer() {
    const el = scrollContainerRef.current;
    if (!el) return;
    const distanceFromBottom = el.scrollHeight - el.scrollTop - el.clientHeight;
    const isNearBottom = distanceFromBottom < 96;
    shouldStickToBottomRef.current = isNearBottom;
    setShowScrollToBottom(!isNearBottom && messages.length > 0);
  }

  function stopActiveStream() {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
      abortControllerRef.current = null;
    }
    setIsStreaming(false);
    setStreamingMessageId(null);
  }

  function handleNewChat() {
    stopActiveStream();
    setActiveConversationId(null);
    setMessages([]);
    setChatError(null);
    shouldStickToBottomRef.current = true;
    setShowScrollToBottom(false);
  }

  async function handleSelectConversation(conversationId: string) {
    if (conversationId === activeConversationId && !loadingMessages) return;

    stopActiveStream();
    setActiveConversationId(conversationId);
    setChatError(null);
    setLoadingMessages(true);
    shouldStickToBottomRef.current = true;
    setShowScrollToBottom(false);

    try {
      const token = await getIdToken();
      const detail = await getConversationDetail(token, conversationId);
      setMessages(detail.messages);
    } catch (err) {
      setMessages([]);
      setChatError(err instanceof Error ? err.message : 'Failed to load conversation.');
    } finally {
      setLoadingMessages(false);
    }
  }

  async function handleRenameConversation(conversationId: string, title: string) {
    try {
      const token = await getIdToken();
      const updated = await renameConversation(token, conversationId, title);
      setConversations((prev) => prev.map((c) => (c.id === conversationId ? updated : c)));
    } catch (err) {
      setChatError(err instanceof Error ? err.message : 'Failed to rename conversation.');
    }
  }

  async function handleDeleteConversation(conversationId: string) {
    try {
      const token = await getIdToken();
      await deleteConversation(token, conversationId);
      setConversations((prev) => prev.filter((c) => c.id !== conversationId));
      if (activeConversationId === conversationId) {
        handleNewChat();
      }
    } catch (err) {
      setChatError(err instanceof Error ? err.message : 'Failed to delete conversation.');
    }
  }

  const sendMessage = useCallback(
    async (rawText: string) => {
      const content = rawText.trim();
      if (!content || isStreaming) return;

      setChatError(null);
      setDraft('');
      shouldStickToBottomRef.current = true;
      setShowScrollToBottom(false);

      const tempUserId = `temp-user-${Date.now()}`;
      const tempAssistantId = `temp-assistant-${Date.now()}`;
      const nowIso = new Date().toISOString();
      const targetConversationId = activeConversationId;

      const optimisticUser: ChatMessage = {
        id: tempUserId,
        conversationId: targetConversationId ?? 'pending',
        userId: user?.uid ?? '',
        role: 'user',
        content,
        createdAt: nowIso,
      };

      const optimisticAssistant: ChatMessage = {
        id: tempAssistantId,
        conversationId: targetConversationId ?? 'pending',
        userId: user?.uid ?? '',
        role: 'assistant',
        content: '',
        createdAt: nowIso,
      };

      setMessages((prev) => [...prev, optimisticUser, optimisticAssistant]);
      setIsStreaming(true);
      setStreamingMessageId(tempAssistantId);

      const controller = new AbortController();
      abortControllerRef.current = controller;

      try {
        const token = await getIdToken();

        await streamChatResponse({
          token,
          message: content,
          conversationId: targetConversationId,
          signal: controller.signal,
          onMeta: (meta) => {
            setActiveConversationId(meta.conversationId);
            setMessages((prev) =>
              prev.map((m) =>
                m.id === tempUserId
                  ? meta.userMessage
                  : m.id === tempAssistantId
                    ? { ...m, conversationId: meta.conversationId }
                    : m
              )
            );

            setConversations((prev) => {
              const existing = prev.find((c) => c.id === meta.conversationId);
              const updatedConv: Conversation = existing
                ? {
                    ...existing,
                    title: meta.conversationTitle,
                    lastMessageAt: new Date().toISOString(),
                    updatedAt: new Date().toISOString(),
                  }
                : {
                    id: meta.conversationId,
                    userId: user?.uid ?? '',
                    title: meta.conversationTitle,
                    lastMessageAt: new Date().toISOString(),
                    createdAt: new Date().toISOString(),
                    updatedAt: new Date().toISOString(),
                  };

              return [updatedConv, ...prev.filter((c) => c.id !== meta.conversationId)];
            });
          },
          onDelta: (delta) => {
            setMessages((prev) =>
              prev.map((m) =>
                m.id === tempAssistantId ? { ...m, content: m.content + delta } : m
              )
            );
          },
          onDone: (done) => {
            if (done.assistantMessage) {
              setMessages((prev) =>
                prev.map((m) => (m.id === tempAssistantId ? done.assistantMessage : m))
              );
            }
          },
        });
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') {
          setMessages((prev) =>
            prev.filter((m) => !(m.id === tempAssistantId && m.content.trim().length === 0))
          );
          return;
        }

        const errorMsg =
          err instanceof Error ? err.message : 'Unable to complete response. Please try again.';
        setChatError(errorMsg);
        setMessages((prev) =>
          prev.filter((m) => !(m.id === tempAssistantId && m.content.trim().length === 0))
        );
      } finally {
        if (abortControllerRef.current === controller) {
          abortControllerRef.current = null;
        }
        setIsStreaming(false);
        setStreamingMessageId(null);
      }
    },
    [activeConversationId, getIdToken, isStreaming, user?.uid]
  );

  const activeConversation = conversations.find((c) => c.id === activeConversationId) ?? null;

  return (
    <div className="flex h-dvh w-full overflow-hidden bg-[#212121] text-[#ececec]">
      <Sidebar
        conversations={conversations}
        activeConversationId={activeConversationId}
        loadingConversations={loadingConversations}
        conversationsError={conversationsError}
        userEmail={user?.email ?? null}
        userName={user?.displayName ?? null}
        isMobileOpen={isMobileSidebarOpen}
        isDesktopCollapsed={isDesktopSidebarCollapsed}
        onCloseMobile={() => setIsMobileSidebarOpen(false)}
        onCollapseDesktop={() => setIsDesktopSidebarCollapsed(true)}
        onNewChat={handleNewChat}
        onSelectConversation={(id) => void handleSelectConversation(id)}
        onRenameConversation={handleRenameConversation}
        onDeleteConversation={(id) => void handleDeleteConversation(id)}
        onLogout={() => void logout()}
      />

      {/* Main Chat Column */}
      <div className="relative flex min-w-0 flex-1 flex-col bg-[#212121]">
        {/* Top Bar (ChatGPT minimal header) */}
        <header className="flex h-14 shrink-0 items-center justify-between px-3 sm:px-4">
          <div className="flex min-w-0 items-center gap-1.5">
            <button
              type="button"
              onClick={() => setIsMobileSidebarOpen(true)}
              aria-label="Open navigation menu"
              className="flex h-9 w-9 items-center justify-center rounded-lg text-neutral-400 transition-colors hover:bg-white/8 hover:text-white md:hidden"
            >
              <Menu className="h-5 w-5" />
            </button>

            {isDesktopSidebarCollapsed && (
              <div className="hidden items-center gap-1 md:flex">
                <button
                  type="button"
                  onClick={() => setIsDesktopSidebarCollapsed(false)}
                  aria-label="Open sidebar"
                  title="Open sidebar"
                  className="flex h-9 w-9 items-center justify-center rounded-lg text-neutral-400 transition-colors hover:bg-white/8 hover:text-white"
                >
                  <PanelLeftOpen className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={handleNewChat}
                  aria-label="New chat"
                  title="New chat"
                  className="flex h-9 w-9 items-center justify-center rounded-lg text-neutral-400 transition-colors hover:bg-white/8 hover:text-white"
                >
                  <SquarePen className="h-4 w-4" />
                </button>
              </div>
            )}

            <div className="flex min-w-0 items-center gap-2 rounded-lg px-2 py-1">
              <span className="truncate text-sm font-semibold text-neutral-100">
                {activeConversation ? activeConversation.title : 'Super AI'}
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={handleNewChat}
            aria-label="Start new chat"
            title="New chat"
            className="flex h-9 w-9 items-center justify-center rounded-lg text-neutral-400 transition-colors hover:bg-white/8 hover:text-white md:hidden"
          >
            <SquarePen className="h-4.5 w-4.5" />
          </button>
        </header>

        {/* Scrollable Message Viewport */}
        <div
          ref={scrollContainerRef}
          onScroll={handleScrollContainer}
          className="relative flex min-h-0 flex-1 flex-col overflow-y-auto"
        >
          {loadingMessages ? (
            <div className="flex flex-1 items-center justify-center p-6 text-sm text-neutral-400">
              <Loader2 className="mr-2 h-4 w-4 animate-spin text-white/80" />
              Loading conversation…
            </div>
          ) : messages.length === 0 ? (
            <EmptyChatState onSelectPrompt={(prompt) => void sendMessage(prompt)} />
          ) : (
            <div className="mx-auto w-full max-w-3xl space-y-6 px-4 py-6 sm:px-6 sm:py-8">
              {messages.map((msg) => (
                <MessageBubble
                  key={msg.id}
                  message={msg}
                  isStreaming={isStreaming && msg.id === streamingMessageId}
                />
              ))}
            </div>
          )}
        </div>

        {/* Floating Scroll-to-Bottom Button */}
        {showScrollToBottom && (
          <div className="pointer-events-none absolute right-0 bottom-28 left-0 z-10 flex justify-center sm:bottom-32">
            <button
              type="button"
              onClick={() => scrollToBottom('smooth')}
              aria-label="Scroll to latest message"
              className="pointer-events-auto flex h-8 w-8 items-center justify-center rounded-full border border-white/15 bg-[#2a2a2a] text-neutral-200 shadow-lg transition-colors hover:bg-[#363636] hover:text-white"
            >
              <ArrowDown className="h-4 w-4" />
            </button>
          </div>
        )}

        {/* Inline Error Banner */}
        {chatError && (
          <div className="shrink-0 px-3 pb-2 sm:px-6">
            <div
              role="alert"
              className="mx-auto flex w-full max-w-3xl items-center justify-between gap-3 rounded-2xl border border-rose-500/30 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-200"
            >
              <div className="flex min-w-0 items-center gap-2">
                <AlertCircle className="h-4 w-4 shrink-0 text-rose-400" />
                <span className="break-words">{chatError}</span>
              </div>
              <button
                type="button"
                onClick={() => setChatError(null)}
                aria-label="Dismiss error"
                className="shrink-0 rounded-md p-1 text-rose-300 transition-colors hover:bg-rose-500/20 hover:text-rose-100"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        )}

        {/* Composer */}
        <ChatInput
          value={draft}
          onChange={setDraft}
          onSend={() => void sendMessage(draft)}
          onStop={stopActiveStream}
          isStreaming={isStreaming}
          disabled={loadingMessages}
        />
      </div>
    </div>
  );
}
