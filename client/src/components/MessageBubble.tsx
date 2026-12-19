import { Check, Copy } from 'lucide-react';
import { useState } from 'react';
import type { ChatMessage } from '../types/chat.ts';
import { BrandLogo } from './BrandLogo.tsx';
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
        <div className="max-w-[85%] rounded-3xl bg-[#2f2f2f] px-4.5 py-3 text-sm leading-relaxed break-words whitespace-pre-wrap text-[#ececec] sm:max-w-[75%] sm:text-[15px]">
          {message.content}
        </div>
      </div>
    );
  }

  const isWaitingForFirstToken = isStreaming && message.content.length === 0;

  return (
    <div className="group flex w-full items-start gap-3.5 sm:gap-4">
      <BrandLogo size="sm" className={`mt-0.5 ${isStreaming ? 'animate-pulse' : ''}`} />

      <div className="min-w-0 flex-1">
        {isWaitingForFirstToken ? (
          <div className="flex items-center gap-2.5 py-1.5 text-sm text-neutral-400">
            <span className="h-3 w-3 animate-pulse rounded-full bg-white/80" />
            <span className="text-xs text-neutral-400">Thinking deeply…</span>
          </div>
        ) : (
          <div>
            <MarkdownMessage content={message.content} />
            {isStreaming && (
              <span
                aria-hidden="true"
                className="ml-1 inline-block h-4 w-2 animate-pulse rounded-full bg-white/85 align-middle"
              />
            )}
          </div>
        )}

        {/* ChatGPT-style footer action row under assistant response */}
        {!isStreaming && message.content.length > 0 && (
          <div className="mt-2 flex items-center gap-1 opacity-100 transition-opacity sm:opacity-0 sm:group-hover:opacity-100">
            <button
              type="button"
              onClick={() => void handleCopy()}
              aria-label="Copy response"
              title="Copy"
              className="inline-flex items-center gap-1.5 rounded-lg px-2 py-1 text-xs text-neutral-400 transition-colors hover:bg-white/8 hover:text-neutral-200"
            >
              {copied ? (
                <>
                  <Check className="h-3.5 w-3.5 text-emerald-400" />
                  <span className="text-emerald-300">Copied</span>
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" />
                  <span>Copy</span>
                </>
              )}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
