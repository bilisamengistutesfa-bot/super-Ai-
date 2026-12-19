import { ArrowUp, Square } from 'lucide-react';
import { useEffect, useRef, type FormEvent, type KeyboardEvent } from 'react';

interface ChatInputProps {
  value: string;
  onChange: (value: string) => void;
  onSend: () => void;
  onStop: () => void;
  isStreaming: boolean;
  disabled?: boolean;
}

export function ChatInput({
  value,
  onChange,
  onSend,
  onStop,
  isStreaming,
  disabled = false,
}: ChatInputProps) {
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 180)}px`;
  }, [value]);

  const canSend = value.trim().length > 0 && !isStreaming && !disabled;

  function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (isStreaming) {
      onStop();
      return;
    }
    if (canSend) {
      onSend();
    }
  }

  function handleKeyDown(e: KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault();
      if (canSend) {
        onSend();
      }
    }
  }

  return (
    <div className="shrink-0 bg-[#212121] px-3 pt-1 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:px-6 sm:pb-4">
      <form
        onSubmit={handleSubmit}
        className="mx-auto flex w-full max-w-3xl items-end gap-2 rounded-[26px] border border-white/10 bg-[#2f2f2f] py-2 pr-2 pl-4 shadow-lg shadow-black/25 transition-colors focus-within:border-white/20"
      >
        <textarea
          ref={textareaRef}
          rows={1}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          onKeyDown={handleKeyDown}
          disabled={disabled}
          placeholder="Message Super AI"
          aria-label="Message Super AI"
          className="max-h-44 min-h-[40px] flex-1 resize-none bg-transparent py-2 text-base leading-relaxed text-[#ececec] placeholder-neutral-400 focus:outline-none disabled:opacity-60 sm:text-[15px]"
        />

        {isStreaming ? (
          <button
            type="submit"
            aria-label="Stop generating"
            title="Stop generating"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white text-[#0d0d0d] transition-opacity hover:opacity-90 active:scale-95"
          >
            <Square className="h-3.5 w-3.5 fill-current" />
          </button>
        ) : (
          <button
            type="submit"
            disabled={!canSend}
            aria-label="Send message"
            title="Send message"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white text-[#0d0d0d] transition-all hover:bg-neutral-200 active:scale-95 disabled:cursor-not-allowed disabled:bg-white/15 disabled:text-neutral-500"
          >
            <ArrowUp className="h-4.5 w-4.5 stroke-[2.25]" />
          </button>
        )}
      </form>

      <p className="mx-auto mt-2 hidden max-w-3xl text-center text-[11px] text-neutral-500 sm:block">
        Super AI can make mistakes. Think critically and verify key facts.
      </p>
    </div>
  );
}
