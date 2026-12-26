"use client";

interface ChatInputBarProps {
  text: string;
  error: string;
  sending: boolean;
  isAuthenticated: boolean;
  onTextChange: (value: string) => void;
  onSubmit: (e: React.FormEvent) => void;
}

export function ChatInputBar({
  text,
  error,
  sending,
  isAuthenticated,
  onTextChange,
  onSubmit,
}: ChatInputBarProps) {
  return (
    <form
      onSubmit={onSubmit}
      className="shrink-0 border-t border-zinc-100 p-3 dark:border-zinc-800"
    >
      {error && (
        <p
          role="alert"
          className="mb-2 text-xs font-medium text-red-600 dark:text-red-400"
        >
          {error}
        </p>
      )}
      <div className="flex w-full gap-2">
        <label htmlFor="fan-chat-input" className="sr-only">
          Fan chat message
        </label>
        <input
          id="fan-chat-input"
          type="text"
          maxLength={200}
          placeholder={
            isAuthenticated
              ? "Type a message..."
              : "Log in to join fan chat..."
          }
          value={text}
          onChange={(e) => onTextChange(e.target.value)}
          className="flex-1 rounded-lg border border-zinc-300 bg-transparent px-3 py-2 text-sm outline-none focus:border-[#009270] focus-visible:ring-2 focus-visible:ring-[#009270]/30 dark:border-zinc-700"
        />
        <button
          type="submit"
          disabled={sending || !text.trim()}
          className="shrink-0 rounded-lg bg-[#009270] px-4 py-2 text-sm font-bold text-white transition hover:bg-[#007a5e] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#009270] disabled:opacity-60"
        >
          {sending ? "Sending..." : "Send"}
        </button>
      </div>
    </form>
  );
}
