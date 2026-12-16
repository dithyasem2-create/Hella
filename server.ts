import "dotenv/config";
import express from "express";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GoogleGenAI } from "@google/genai";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT) || 3000;

interface ChatMessage {
  role: "user" | "assistant";
  text: string;
}

interface PlannerContextPayload {
  userName?: string;
  selectedDate?: string;
  weekday?: string;
  dayOfYear?: number;
  plans?: Array<{ text: string; time?: string; done: boolean }>;
  moves?: Array<{ text: string; done: boolean }>;
  todos?: Array<{ text: string; done: boolean }>;
  checkin?: {
    mood?: string;
    sleepHours?: number;
    waterCups?: number;
  };
  weekSummary?: Array<{
    date: string;
    weekday: string;
    plansCount: number;
    openTodosCount: number;
  }>;
  upcomingCountdowns?: Array<{ name: string; date: string; daysLeft: number }>;
}

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error("MISSING_API_KEY");
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { "User-Agent": "aistudio-build" } },
  });
}

function formatPlannerSystemInstruction(ctx?: PlannerContextPayload): string {
  const name = ctx?.userName?.trim() || "friend";
  const dateLabel = ctx?.selectedDate
    ? `${ctx.weekday || ""} ${ctx.selectedDate} (day ${ctx.dayOfYear || "?"} of 365)`
    : "2027 planner";

  const plansText =
    ctx?.plans && ctx.plans.length > 0
      ? ctx.plans
          .map(
            (p) =>
              `- [${p.done ? "x" : " "}] ${p.time ? `${p.time} ` : ""}${p.text}`
          )
          .join("\n")
      : "None scheduled yet.";

  const movesText =
    ctx?.moves && ctx.moves.some((m) => m.text.trim())
      ? ctx.moves
          .filter((m) => m.text.trim())
          .map((m) => `- [${m.done ? "x" : " "}] ${m.text}`)
          .join("\n")
      : "None set yet.";

  const todosText =
    ctx?.todos && ctx.todos.length > 0
      ? ctx.todos
          .map((t) => `- [${t.done ? "x" : " "}] ${t.text}`)
          .join("\n")
      : "No to-dos listed yet.";

  const checkin = ctx?.checkin;
  const checkinText = checkin
    ? `Mood: ${checkin.mood || "not logged"}, Sleep: ${
        typeof checkin.sleepHours === "number" ? `${checkin.sleepHours} hrs` : "not logged"
      }, Water: ${typeof checkin.waterCups === "number" ? `${checkin.waterCups}/8 cups` : "0/8 cups"}`
    : "Not logged yet.";

  const weekText =
    ctx?.weekSummary && ctx.weekSummary.length > 0
      ? ctx.weekSummary
          .map(
            (d) =>
              `${d.weekday} (${d.date}): ${d.plansCount} plans, ${d.openTodosCount} open to-dos`
          )
          .join("; ")
      : "No week summary provided.";

  const countdownsText =
    ctx?.upcomingCountdowns && ctx.upcomingCountdowns.length > 0
      ? ctx.upcomingCountdowns
          .slice(0, 5)
          .map((c) => `${c.name} on ${c.date} (${c.daysLeft} days left)`)
          .join("; ")
      : "None.";

  return `You are the warm, practical, encouraging built-in assistant inside "Dear Me", ${name}'s 2027 digital planner and junk journal.
Be concise, grounded, kind, and actionable. Write in friendly, clear plain prose or short bullet lists (under ~180 words unless they ask for a full breakdown).
Never mention astrology, horoscopes, or zodiac signs.
Always reference ${name}'s real planner entries below when helping plan their week, pick a first step, or rescue a messy day.

CURRENT PLANNER SNAPSHOT (${dateLabel}):
Plans today:
${plansText}

Your 3 Moves today:
${movesText}

To-do list today:
${todosText}

Check-in today:
${checkinText}

7-day window around selected date:
${weekText}

Upcoming countdowns:
${countdownsText}`;
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: "1mb" }));

  app.post("/api/chat", async (req, res) => {
    try {
      const body = req.body as {
        message?: string;
        history?: ChatMessage[];
        context?: PlannerContextPayload;
      };

      const message = typeof body?.message === "string" ? body.message.trim() : "";
      if (!message) {
        res.status(400).json({ error: "Please type a question for your planner." });
        return;
      }

      const ai = getGeminiClient();
      const systemInstruction = formatPlannerSystemInstruction(body.context);
      const history = Array.isArray(body.history) ? body.history.slice(-12) : [];

      const transcript =
        history.length > 0
          ? history
              .map(
                (m) =>
                  `${m.role === "user" ? "User" : "Planner"}: ${m.text.trim()}`
              )
              .join("\n\n") + `\n\nUser: ${message}`
          : message;

      const interaction = await ai.interactions.create({
        model: "gemini-4-hydrogen",
        input: transcript,
        system_instruction: systemInstruction,
        store: false,
      });

      const reply = interaction.output_text?.trim();
      if (!reply) {
        res.status(502).json({
          error: "Your planner could not generate a reply right now. Please try again.",
        });
        return;
      }

      res.json({ reply });
    } catch (err: unknown) {
      const errorObj = err as { message?: string; status?: number };
      const msg = errorObj?.message || "Unknown error";

      if (msg === "MISSING_API_KEY") {
        res.status(503).json({
          error:
            "Gemini API key is not configured yet. Add GEMINI_API_KEY in Settings > Secrets.",
        });
        return;
      }

      if (msg.includes("API_KEY_INVALID") || errorObj?.status === 400 || errorObj?.status === 403) {
        res.status(errorObj?.status === 403 ? 403 : 400).json({
          error:
            "Gemini API key was rejected or lacks permission. Please verify GEMINI_API_KEY in Settings > Secrets.",
        });
        return;
      }

      if (errorObj?.status === 429 || msg.includes("RESOURCE_EXHAUSTED")) {
        res.status(429).json({
          error: "Rate limit reached right now. Please wait a moment and try again.",
        });
        return;
      }

      console.error("Planner chat error:", err);
      res.status(500).json({
        error: "Could not reach your planner assistant right now. Please try again.",
      });
    }
  });

  if (process.env.NODE_ENV !== "production") {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, "dist");
    app.use(express.static(distPath));
    app.get("*", (_req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Dear Me server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
