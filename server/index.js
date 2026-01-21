import dotenv from "dotenv"
import { fileURLToPath } from "url"
import { dirname, resolve } from "path"
import cors from "cors"
import express from "express"
import OpenAI from "openai"
import { z } from "zod"

// Load .env from project root (one level up from server/)
const __filename = fileURLToPath(import.meta.url)
const __dirname = dirname(__filename)
dotenv.config({ path: resolve(__dirname, "..", ".env") })

const PORT = Number(process.env.PORT || 8787)

const app = express()
app.use(cors())
app.use(express.json({ limit: "2mb" }))

app.get("/api/health", (_req, res) => {
  res.json({ ok: true })
})

// Debug: Check if env vars are loaded
console.log("=== ENV Debug ===")
console.log("OPENROUTER_API_KEY exists:", !!process.env.OPENROUTER_API_KEY)
console.log("OPENROUTER_API_KEY prefix:", process.env.OPENROUTER_API_KEY?.slice(0, 6) || "NOT FOUND")
console.log("OPENAI_API_KEY exists:", !!process.env.OPENAI_API_KEY)
console.log("AI_TUTOR_MOCK:", process.env.AI_TUTOR_MOCK)
console.log("=================")


const TutorRequestSchema = z.object({
  mode: z.enum(["chat", "summarize", "flashcards", "quiz"]).default("chat"),
  message: z.string().default(""),
  noteText: z.string().default(""),
  history: z
    .array(
      z.object({
        role: z.enum(["user", "assistant"]),
        content: z.string(),
      }),
    )
    .default([]),
})

function buildPrompt({ mode, message, noteText }) {
  const note = (noteText || "").trim()
  const noteBlock = note ? `\n\nSTUDENT NOTES:\n${note}\n` : "\n\nSTUDENT NOTES: (none)\n"

  switch (mode) {
    case "summarize":
      return [
        {
          role: "user",
          content:
            "Summarize my notes into a clear study guide with headings, key takeaways, and a short 'what to practice next' section." +
            noteBlock,
        },
      ]
    case "flashcards":
      return [
        {
          role: "user",
          content:
            "Create 10 flashcards from my notes. Format as:\nQ: ...\nA: ...\n\nKeep answers concise and accurate." +
            noteBlock,
        },
      ]
    case "quiz":
      return [
        {
          role: "user",
          content:
            "Quiz me on my notes. Ask 7 questions: 4 short-answer, 2 multiple-choice, 1 challenge problem. Do NOT include answers yet; wait for me to respond." +
            noteBlock,
        },
      ]
    case "chat":
    default:
      return [
        {
          role: "user",
          content:
            "You are an AI tutor. Use the student's notes as the primary context. If the notes are missing details, ask a clarifying question before guessing.\n\nNow help with: " +
            (message || "(no message)") +
            noteBlock,
        },
      ]
  }
}

app.post("/api/tutor", async (req, res) => {
  const parsed = TutorRequestSchema.safeParse(req.body)
  if (!parsed.success) {
    return res.status(400).json({ error: "Invalid request", details: parsed.error.flatten() })
  }

  const { mode, message, noteText, history } = parsed.data

  const mock = String(process.env.AI_TUTOR_MOCK || "").toLowerCase()
  if (mock === "1" || mock === "true") {
    const canned =
      mode === "summarize"
        ? "Mock summary:\n- Key idea 1...\n- Key idea 2...\n\nPractice next: ..."
        : mode === "flashcards"
          ? "Q: Mock question?\nA: Mock answer.\n\nQ: Another?\nA: ..."
          : mode === "quiz"
            ? "1) Short answer: ...\n2) Short answer: ...\n3) Short answer: ...\n4) Short answer: ...\n5) MCQ: ...\n6) MCQ: ...\n7) Challenge: ..."
            : `Mock tutor reply based on your notes.\n\nYou asked: ${message || "(no message)"}`
    return res.json({ text: canned })
  }

  // OpenRouter is OpenAI-compatible; prefer OPENROUTER_API_KEY if provided.
  const apiKey = process.env.OPENROUTER_API_KEY || process.env.OPENAI_API_KEY
  if (!apiKey) {
    return res.status(500).json({
      error:
        "Missing OPENROUTER_API_KEY (or OPENAI_API_KEY). Set it in your .env, or set AI_TUTOR_MOCK=1 to run without a key.",
    })
  }

  // Default to OpenRouter if you didn't set a base URL.
  const baseURL = process.env.OPENAI_BASE_URL || "https://openrouter.ai/api/v1"

  const client = new OpenAI({
    apiKey,
    baseURL,
    defaultHeaders: {
      // Optional but recommended by OpenRouter
      "HTTP-Referer": process.env.OPENROUTER_SITE_URL || "http://localhost:5173",
      "X-Title": process.env.OPENROUTER_APP_NAME || "AI Tutor",
    },
  })

  // Per your requirement: always use this model unless you explicitly override it.
  const model = process.env.OPENAI_MODEL || "meta-llama/llama-3.3-70b-instruct:free"

  const messages = [
    { role: "system", content: "You are a precise, friendly tutor. Be concise, structured, and avoid hallucinations." },
    ...history.map((m) => ({ role: m.role, content: m.content })),
    ...buildPrompt({ mode, message, noteText }),
  ]

  try {
    const completion = await client.chat.completions.create({
      model,
      messages,
      temperature: 0.3,
    })

    const text = completion.choices?.[0]?.message?.content || ""
    return res.json({ text })
  } catch (err) {
    console.error(err)
    return res.status(500).json({ error: "Tutor request failed." })
  }
})

app.listen(PORT, () => {
  console.log(`Tutor API listening on http://localhost:${PORT}`)
})

