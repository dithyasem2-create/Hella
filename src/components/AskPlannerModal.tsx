import React, { useEffect, useRef, useState } from "react";
import { Loader2, Send, X } from "lucide-react";
import { PlannerState } from "../types";
import {
  formatReadableDate,
  getDayOfYear2027,
  getDaysLeftFromToday,
  getWeekdayName,
  getWeekWindow,
} from "../utils/dates";
import { createEmptyDay } from "../utils/storage";

interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  text: string;
}

interface AskPlannerModalProps {
  open: boolean;
  onClose: () => void;
  selectedDate: string;
  state: PlannerState;
  initialPrompt?: string | null;
  onClearInitialPrompt?: () => void;
}

const STARTER_PROMPTS = [
  "rescue my messy day",
  "help me plan my week",
  "what should i tackle first today?",
  "check in on my mood & energy",
];

export const AskPlannerModal: React.FC<AskPlannerModalProps> = ({
  open,
  onClose,
  selectedDate,
  state,
  initialPrompt,
  onClearInitialPrompt,
}) => {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const bottomRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (open && initialPrompt) {
      setInput(initialPrompt);
      onClearInitialPrompt?.();
    }
  }, [open, initialPrompt, onClearInitialPrompt]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, loading]);

  if (!open) return null;

  const buildContextPayload = () => {
    const day = state.days[selectedDate] ?? createEmptyDay();
    const weekDates = getWeekWindow(selectedDate);
    const weekSummary = weekDates.map((dk) => {
      const d = state.days[dk];
      return {
        date: dk,
        weekday: getWeekdayName(dk),
        plansCount: d?.plans?.length ?? 0,
        openTodosCount: d?.todos?.filter((t) => !t.done).length ?? 0,
      };
    });

    const upcomingCountdowns = [...state.countdowns]
      .map((c) => ({
        name: c.name,
        date: c.date,
        daysLeft: getDaysLeftFromToday(c.date),
      }))
      .filter((c) => c.daysLeft >= 0)
      .sort((a, b) => a.daysLeft - b.daysLeft);

    return {
      userName: state.userName,
      selectedDate,
      weekday: getWeekdayName(selectedDate),
      dayOfYear: getDayOfYear2027(selectedDate),
      plans: day.plans.map((p) => ({ text: p.text, time: p.time, done: p.done })),
      moves: day.moves.map((m) => ({ text: m.text, done: m.done })),
      todos: day.todos.map((t) => ({ text: t.text, done: t.done })),
      checkin: day.checkin,
      weekSummary,
      upcomingCountdowns,
    };
  };

  const sendMessage = async (textToSend: string) => {
    const trimmed = textToSend.trim();
    if (!trimmed || loading) return;

    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      role: "user",
      text: trimmed,
    };

    const nextMessages = [...messages, userMsg];
    setMessages(nextMessages);
    setInput("");
    setError(null);
    setLoading(true);

    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: trimmed,
          history: messages.map((m) => ({ role: m.role, text: m.text })),
          context: buildContextPayload(),
        }),
      });

      const data = (await res.json()) as { reply?: string; error?: string };

      if (!res.ok || !data.reply) {
        setError(
          data.error || "Could not get a response from your planner right now."
        );
        return;
      }

      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: "assistant",
          text: data.reply!,
        },
      ]);
    } catch {
      setError("Network error reaching your planner. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void sendMessage(input);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Ask my planner anything"
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/60 backdrop-blur-sm p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="paper-card w-full sm:max-w-xl h-[82dvh] sm:h-[620px] rounded-t-2xl sm:rounded-2xl flex flex-col overflow-hidden"
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-3 px-4 py-3 border-b border-[var(--border-paper)] bg-[var(--bg-paper-alt)]">
          <div className="min-w-0">
            <h2 className="font-hand text-2xl sm:text-3xl font-bold leading-none">
              ask my planner anything
            </h2>
            <p className="text-xs text-[var(--text-muted)] mt-1 truncate">
              reading {getWeekdayName(selectedDate)}, {formatReadableDate(selectedDate)}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close planner chat"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-md border border-[var(--border-paper)] bg-[var(--bg-paper)] hover:opacity-85 shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Messages */}
        <div className="flex-1 overflow-y-auto p-4 space-y-3">
          {messages.length === 0 ? (
            <div className="space-y-4 py-2">
              <p className="text-sm text-[var(--text-muted)] leading-relaxed">
                i can see your plans, 3 moves, to-dos, and mood check-in for{" "}
                <span className="font-bold text-[var(--text-primary)]">
                  {formatReadableDate(selectedDate)}
                </span>{" "}
                plus your week ahead. ask me anything!
              </p>
              <div className="flex flex-wrap gap-2">
                {STARTER_PROMPTS.map((prompt) => (
                  <button
                    key={prompt}
                    type="button"
                    onClick={() => void sendMessage(prompt)}
                    className="min-h-[44px] px-3 py-1.5 rounded-md border border-[var(--border-paper)] bg-[var(--bg-paper-alt)] text-xs font-bold hover:border-[var(--accent-primary)] transition-colors text-left"
                  >
                    {prompt}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            messages.map((m) => (
              <div
                key={m.id}
                className={`flex ${m.role === "user" ? "justify-end" : "justify-start"}`}
              >
                <div
                  style={{
                    backgroundColor:
                      m.role === "user"
                        ? "var(--accent-primary)"
                        : "var(--bg-paper-alt)",
                    color:
                      m.role === "user"
                        ? "var(--accent-primary-ink)"
                        : "var(--text-primary)",
                    borderColor:
                      m.role === "user"
                        ? "var(--accent-primary)"
                        : "var(--border-paper)",
                  }}
                  className="max-w-[88%] px-3.5 py-2.5 rounded-xl border text-sm whitespace-pre-wrap leading-relaxed"
                >
                  {m.text}
                </div>
              </div>
            ))
          )}

          {loading && (
            <div className="flex items-center gap-2 text-xs text-[var(--text-muted)] py-1">
              <Loader2 className="w-4 h-4 animate-spin" />
              <span>checking your planner...</span>
            </div>
          )}

          {error && (
            <div
              role="alert"
              className="p-3 rounded-lg border border-[#ff4fa3] bg-[#ff4fa3]/15 text-xs text-[var(--text-primary)]"
            >
              {error}
            </div>
          )}

          <div ref={bottomRef} />
        </div>

        {/* Input */}
        <form
          onSubmit={handleSubmit}
          style={{ paddingBottom: "max(0.75rem, env(safe-area-inset-bottom))" }}
          className="px-3 pt-3 border-t border-[var(--border-paper)] bg-[var(--bg-paper-alt)] flex gap-2"
        >
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="ask how to rescue today, plan your week..."
            aria-label="Message your planner"
            className="flex-1 min-w-0 min-h-[44px] px-3 py-2 text-sm rounded-md bg-[var(--input-bg)] border border-[var(--border-paper)] text-[var(--text-primary)] placeholder:text-[var(--text-muted)]/60"
          />
          <button
            type="submit"
            disabled={loading || !input.trim()}
            aria-label="Send message"
            style={{
              backgroundColor: "var(--accent-primary)",
              color: "var(--accent-primary-ink)",
            }}
            className="min-h-[44px] min-w-[44px] px-4 rounded-md font-bold text-sm flex items-center justify-center gap-1.5 disabled:opacity-45 shrink-0"
          >
            <Send className="w-4 h-4" />
            <span className="hidden sm:inline">send</span>
          </button>
        </form>
      </div>
    </div>
  );
};
