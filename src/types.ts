export type ThemeName = "midnight" | "lilac" | "bubblegum";

export type PageId =
  | "today"
  | "month"
  | "year"
  | "track"
  | "lists"
  | "hella"
  | "drawer"
  | "wrapped"
  | "countdowns";

export type MoodValue = "great" | "good" | "okay" | "low" | "rough";

export interface PlanItem {
  id: string;
  text: string;
  time?: string;
  done: boolean;
}

export interface MoveItem {
  id: string;
  text: string;
  done: boolean;
}

export interface TodoItem {
  id: string;
  text: string;
  done: boolean;
}

export interface DayCheckIn {
  mood?: MoodValue;
  sleepHours?: number;
  waterCups: number;
}

export interface DayData {
  plans: PlanItem[];
  moves: [MoveItem, MoveItem, MoveItem];
  todos: TodoItem[];
  checkin: DayCheckIn;
  diary: string;
}

export interface YearGoal {
  id: string;
  text: string;
  done: boolean;
}

export interface Habit {
  id: string;
  name: string;
  /** Map of YYYY-MM-DD -> true */
  checks: Record<string, boolean>;
}

export type ListKey =
  | "morning routine"
  | "night routine"
  | "self-care"
  | "reading list"
  | "wish list"
  | "groceries"
  | "travel"
  | "workouts"
  | "brain dump";

export interface ListEntry {
  id: string;
  text: string;
  done: boolean;
}

export type DrawerCategory =
  | "thought"
  | "quote"
  | "link"
  | "song"
  | "place"
  | "want to buy"
  | "recipe"
  | "ticket";

export interface DrawerItem {
  id: string;
  category: DrawerCategory;
  title: string;
  detail?: string;
  createdAt: number;
}

export interface CountdownItem {
  id: string;
  name: string;
  date: string; // YYYY-MM-DD
}

export interface PlacedSticker {
  id: string;
  emoji: string;
  x: number; // percentage 0..95
  y: number; // px from top of page canvas
  size?: number; // px (24..220)
  rotation: number;
}

export interface PlannerState {
  theme?: ThemeName;
  userName: string;
  themeFor2027: string;
  days: Record<string, DayData>;
  goals: YearGoal[];
  habits: Habit[];
  lists: Record<ListKey, ListEntry[]>;
  drawer: DrawerItem[];
  countdowns: CountdownItem[];
  stickers: Record<PageId, PlacedSticker[]>;
}
