export type TutorMode = "chat" | "summarize" | "flashcards" | "quiz"

export type TutorMessage = {
  role: "user" | "assistant"
  content: string
}

export async function requestTutor(args: {
  mode: TutorMode
  message: string
  noteText: string
  history: TutorMessage[]
  signal?: AbortSignal
}): Promise<{ text: string }> {
  const res = await fetch("/api/tutor", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      mode: args.mode,
      message: args.message,
      noteText: args.noteText,
      history: args.history,
    }),
    signal: args.signal,
  })

  const data = (await res.json().catch(() => null)) as unknown
  if (!res.ok) {
    const msg = (() => {
      if (!data || typeof data !== "object") return `Request failed (${res.status})`
      if (!("error" in data)) return `Request failed (${res.status})`
      const errVal = (data as { error?: unknown }).error
      return typeof errVal === "string" ? errVal : String(errVal ?? `Request failed (${res.status})`)
    })()
    throw new Error(msg)
  }

  if (!data || typeof data !== "object" || !("text" in data)) {
    throw new Error("Unexpected response from tutor API.")
  }

  return { text: String((data as { text?: unknown }).text ?? "") }
}

