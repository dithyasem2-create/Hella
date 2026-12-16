import React, { memo, useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import {
  formatReadableDate,
  getCalendarDayOfYear,
  getWeekdayName,
  getWindowEndDate,
  shiftDateInWindow,
} from "../utils/dates";
import { RansomTitle } from "../components/RansomTitle";
import { WashiCard } from "../components/WashiCard";

interface HellaPageProps {
  startDate: string;
  selectedDate: string;
  onChangeDate: (dateKey: string) => void;
  diaryText: string;
  onChangeDiary: (dateKey: string, text: string) => void;
}

const DAILY_PROMPTS = [
  "what small moment today felt like yours alone?",
  "what is taking up the most space in your head right now?",
  "describe today's weather, soundtrack, or vibe in three sentences.",
  "what made you laugh or breathe easier today?",
  "what is one thing you're secretly proud of lately?",
  "if today were a Polaroid, what would be in the frame?",
  "what do you want to remember about this exact season of your life?",
  "who or what gave you energy today, and what drained it?",
  "write a short pep talk to next-week you.",
  "what tiny ritual made today feel softer?",
  "what song has been looping in your brain lately and why?",
  "what is something you're letting go of before tomorrow?",
  "name three ordinary things you noticed today.",
  "how did your body feel today, honestly?",
  "what would make tomorrow 10% calmer?",
  "what are you looking forward to right now?",
  "if you could pause time for an hour today, what would you do?",
  "what did you learn about yourself this week?",
  "what is a boundary you kept—or want to keep—today?",
  "describe your current mood as a room or a color palette.",
];

export const HellaPage: React.FC<HellaPageProps> = memo(({
  startDate,
  selectedDate,
  onChangeDate,
  diaryText,
  onChangeDiary,
}) => {
  const [draft, setDraft] = useState(diaryText);
  const draftDateRef = useRef(selectedDate);
  const draftRef = useRef(diaryText);
  const timerRef = useRef<number | null>(null);

  // Sync local draft when switching days or importing backup
  useEffect(() => {
    draftDateRef.current = selectedDate;
    draftRef.current = diaryText;
    setDraft(diaryText);
  }, [selectedDate, diaryText]);

  const flushDraft = () => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    if (draftRef.current !== diaryText) {
      onChangeDiary(draftDateRef.current, draftRef.current);
    }
  };

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
      }
      onChangeDiary(draftDateRef.current, draftRef.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleChange = (val: string) => {
    setDraft(val);
    draftRef.current = val;
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
    }
    const targetDate = selectedDate;
    timerRef.current = window.setTimeout(() => {
      timerRef.current = null;
      onChangeDiary(targetDate, val);
    }, 150);
  };

  const endDate = getWindowEndDate(startDate);
  const { dayOfYear, daysInYear } = getCalendarDayOfYear(selectedDate);
  const prompt = DAILY_PROMPTS[(dayOfYear - 1) % DAILY_PROMPTS.length];
  const wordCount = draft.trim() ? draft.trim().split(/\s+/).length : 0;

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <RansomTitle text="Hella" />
          <p className="font-hand text-2xl text-[var(--text-muted)] mt-1">
            my diary · {getWeekdayName(selectedDate)}, {formatReadableDate(selectedDate)}
          </p>
        </div>

        <div className="flex items-center gap-1.5 bg-[var(--bg-paper)] border border-[var(--border-paper)] rounded-lg p-1 shadow-sm">
          <button
            type="button"
            disabled={selectedDate <= startDate}
            onClick={() => {
              flushDraft();
              onChangeDate(shiftDateInWindow(selectedDate, -1, startDate));
            }}
            aria-label="Previous diary day"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-md hover:bg-[var(--bg-paper-alt)] disabled:opacity-35"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>
          <span className="px-2 text-xs font-bold tabular-nums whitespace-nowrap">
            day {dayOfYear} / {daysInYear}
          </span>
          <button
            type="button"
            disabled={selectedDate >= endDate}
            onClick={() => {
              flushDraft();
              onChangeDate(shiftDateInWindow(selectedDate, 1, startDate));
            }}
            aria-label="Next diary day"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-md hover:bg-[var(--bg-paper-alt)] disabled:opacity-35"
          >
            <ChevronRight className="w-5 h-5" />
          </button>
        </div>
      </header>

      <WashiCard
        title="today's prompt"
        subtitle={prompt}
        tapeColor="pink"
        tapeTilt="right"
        headerRight={
          <span className="text-xs text-[var(--text-muted)] tabular-nums">
            {wordCount} {wordCount === 1 ? "word" : "words"} · autosaved
          </span>
        }
      >
        <textarea
          value={draft}
          onChange={(e) => handleChange(e.target.value)}
          onBlur={flushDraft}
          placeholder="write it all down..."
          aria-label={`Diary entry for ${formatReadableDate(selectedDate)}`}
          rows={12}
          className="lined-paper w-full min-h-[384px] px-3 py-1 text-base text-[var(--text-primary)] placeholder:text-[var(--text-muted)]/55 rounded-md border border-[var(--border-paper)] resize-y focus:outline-none"
        />
      </WashiCard>
    </div>
  );
});
