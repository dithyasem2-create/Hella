export type EmojiCategoryId =
  | "recent"
  | "smileys"
  | "people"
  | "animals"
  | "food"
  | "travel"
  | "activities"
  | "objects"
  | "symbols"
  | "flags";

export type LoadableEmojiCategoryId = Exclude<EmojiCategoryId, "recent">;

export interface EmojiCategoryMeta {
  id: EmojiCategoryId;
  label: string;
  icon: string;
}

/** Compact tuple stored in each bundled JSON file: [unicode, label, keywords] */
export type RawEmojiTuple = [string, string, string];

export interface EmojiEntry {
  emoji: string;
  name: string;
  keywords: string;
}

export const EMOJI_CATEGORIES: EmojiCategoryMeta[] = [
  { id: "recent", label: "Recent", icon: "🕒" },
  { id: "smileys", label: "Smileys", icon: "😊" },
  { id: "people", label: "People", icon: "🫶" },
  { id: "animals", label: "Animals", icon: "🦋" },
  { id: "food", label: "Food", icon: "🍰" },
  { id: "travel", label: "Travel", icon: "✈️" },
  { id: "activities", label: "Activities", icon: "🎀" },
  { id: "objects", label: "Objects", icon: "🕯️" },
  { id: "symbols", label: "Symbols", icon: "✨" },
  { id: "flags", label: "Flags", icon: "🏁" },
];

export const LOADABLE_CATEGORY_IDS: LoadableEmojiCategoryId[] = [
  "smileys",
  "people",
  "animals",
  "food",
  "travel",
  "activities",
  "objects",
  "symbols",
  "flags",
];

const categoryLoaders: Record<
  LoadableEmojiCategoryId,
  () => Promise<{ default: string[][] }>
> = {
  smileys: () => import("./smileys.json"),
  people: () => import("./people.json"),
  animals: () => import("./animals.json"),
  food: () => import("./food.json"),
  travel: () => import("./travel.json"),
  activities: () => import("./activities.json"),
  objects: () => import("./objects.json"),
  symbols: () => import("./symbols.json"),
  flags: () => import("./flags.json"),
};

const categoryCache = new Map<LoadableEmojiCategoryId, EmojiEntry[]>();
const inflightCache = new Map<LoadableEmojiCategoryId, Promise<EmojiEntry[]>>();
let allEmojisCache: EmojiEntry[] | null = null;

function mapTuples(tuples: string[][]): EmojiEntry[] {
  return tuples.map(([emoji, name = "", keywords = ""]) => ({
    emoji,
    name,
    keywords,
  }));
}

export function getCachedEmojiCategory(
  id: LoadableEmojiCategoryId
): EmojiEntry[] | undefined {
  return categoryCache.get(id);
}

export async function loadEmojiCategory(
  id: LoadableEmojiCategoryId
): Promise<EmojiEntry[]> {
  const cached = categoryCache.get(id);
  if (cached) return cached;

  const existing = inflightCache.get(id);
  if (existing) return existing;

  const promise = categoryLoaders[id]().then((mod) => {
    const entries = mapTuples(mod.default);
    categoryCache.set(id, entries);
    inflightCache.delete(id);
    return entries;
  });

  inflightCache.set(id, promise);
  return promise;
}

export function getCachedAllEmojis(): EmojiEntry[] | null {
  return allEmojisCache;
}

export async function loadAllEmojis(): Promise<EmojiEntry[]> {
  if (allEmojisCache) return allEmojisCache;
  const groups = await Promise.all(
    LOADABLE_CATEGORY_IDS.map((id) => loadEmojiCategory(id))
  );
  allEmojisCache = groups.flat();
  return allEmojisCache;
}

export function searchEmojis(entries: EmojiEntry[], rawQuery: string): EmojiEntry[] {
  const query = rawQuery.trim().toLowerCase();
  if (!query) return [];
  const tokens = query.split(/\s+/).filter(Boolean);
  if (tokens.length === 0) return [];

  const scored: Array<{ entry: EmojiEntry; score: number }> = [];

  for (const entry of entries) {
    const name = entry.name;
    const keywords = entry.keywords;
    const emoji = entry.emoji;

    let allMatch = true;
    let score = 0;

    for (const token of tokens) {
      if (emoji === token) {
        score += 100;
      } else if (name === token) {
        score += 80;
      } else if (name.startsWith(token)) {
        score += 50;
      } else if (` ${name} `.includes(` ${token} `)) {
        score += 45;
      } else if (name.includes(token)) {
        score += 30;
      } else if (` ${keywords} `.includes(` ${token} `)) {
        score += 25;
      } else if (keywords.includes(token)) {
        score += 10;
      } else {
        allMatch = false;
        break;
      }
    }

    if (allMatch) {
      scored.push({ entry, score });
    }
  }

  scored.sort((a, b) => b.score - a.score);
  return scored.map((s) => s.entry);
}
