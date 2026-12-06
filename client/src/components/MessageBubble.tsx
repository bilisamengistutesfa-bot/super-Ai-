import { Check, Copy, Sparkles } from 'lucide-react';
import { useState } from 'react';
import type { ChatMessage } from '../types/chat.ts';
import { MarkdownMessage } from './MarkdownMessage.tsx';

interface MessageBubbleProps {
  message: ChatMessage;
  isStreaming?: boolean;
}

export function MessageBubble({ message, isStreaming = false }: MessageBubbleProps) {
  const [copied, setCopied] = useState(false);
  const isUser = message.role === 'user';

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(message.content);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard API unavailable
    }
  }

  if (isUser) {
    return (
      <div className="flex w-full justify-end">
        <div className="max-w-[85%] rounded-2xl rounded-br-md border border-zinc-700/60 bg-zinc-800/90 px-4 py-3 text-sm leading-relaxed break-words whitespace-pre-wrap text-zinc-100 shadow-sm sm:max-w-[75%] sm:text-[15px]">
          {message.content}
        </div>
      </div>
    );
  }

  const isWaitingForFirstToken = isStreaming && message.content.length === 0;

  return (
    <div className="group flex w-full items-start gap-3 sm:gap-3.5">
      <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-indigo-500/25 bg-indigo-500/10">
        <Sparkles className={`h-4 w-4 text-indigo-400 ${isStreaming ? 'animate-pulse' : ''}`} />
      </div>

      <div className="min-w-0 flex-1">
        <div className="mb-1 flex items-center justify-between gap-2">
          <span className="text-xs font-medium text-zinc-400">Super AI</span>
          {!isStreaming && message.content.length > 0 && (
            <button
              type="button"
              onClick={() => void handleCopy()}
              aria-label="Copy response"
              className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] text-zinc-500 opacity-100 transition-all hover:bg-zinc-900 hover:text-zinc-300 sm:opacity-0 sm:group-hover:opacity-100"
            >
              {copied ? (
                <>
                  <Check className="h-3 w-3 text-emerald-400" />
                  <span className="text-emerald-300">Copied</span>
                </>
              ) : (
                <>
                  <Copy className="h-3 w-3" />
                  <span>Copy</span>
                </>
              )}
            </button>
          )}
        </div>

        {isWaitingForFirstToken ? (
          <div className="flex items-center gap-2 py-1.5 text-sm text-zinc-400">
            <span className="inline-flex gap-1">
              <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-indigo-400 [animation-delay:-0.3s]" />
              <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-indigo-400 [animation-delay:-0.15s]" />
              <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-indigo-400" />
            </span>
            <span className="text-xs text-zinc-400">Thinking deeply…</span>
          </div>
        ) : (
          <div>
            <MarkdownMessage content={message.content} />
            {isStreaming && (
              <span
                aria-hidden="true"
                className="ml-1 inline-block h-4 w-1.5 animate-pulse rounded-xs bg-indigo-400 align-middle"
              />
            )}
          </div>
        )}
      </div>
    </div>
  );
}
