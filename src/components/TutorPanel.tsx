import { useEffect, useMemo, useRef, useState } from "react"
import type { Editor } from "@tiptap/react"

import { Button } from "@/components/tiptap-ui-primitive/button"
import { Input } from "@/components/tiptap-ui-primitive/input"
import { Card } from "@/components/tiptap-ui-primitive/card"

import { requestTutor, type TutorMessage, type TutorMode } from "@/lib/tutor-api"

type Props = {
  editor: Editor | null
  noteText: string
}

function clampContext(noteText: string, maxChars: number) {
  const text = (noteText || "").trim()
  if (text.length <= maxChars) return text
  return text.slice(0, maxChars) + "\n\n[...truncated for context...]"
}

export function TutorPanel({ editor, noteText }: Props) {
  const [messages, setMessages] = useState<TutorMessage[]>([])
  const [input, setInput] = useState("")
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const listRef = useRef<HTMLDivElement>(null)

  const contextText = useMemo(() => clampContext(noteText, 12000), [noteText])

  useEffect(() => {
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight })
  }, [messages, busy])

  const run = async (mode: TutorMode, message: string) => {
    setError(null)
    setBusy(true)

    const nextHistory: TutorMessage[] =
      mode === "chat"
        ? [...messages, { role: "user", content: message }]
        : [...messages, { role: "user", content: `/${mode}` }]

    setMessages(nextHistory)

    try {
      const { text } = await requestTutor({
        mode,
        message,
        noteText: contextText,
        history: messages.slice(-12),
      })
      setMessages((prev) => [...prev, { role: "assistant", content: text }])
    } catch (e) {
      setError(e instanceof Error ? e.message : "Tutor request failed.")
    } finally {
      setBusy(false)
    }
  }

  const insertIntoNote = (text: string) => {
    if (!editor) return
    editor.chain().focus().insertContent(`\n\n${text}\n`).run()
  }

  const lastAssistant = [...messages].reverse().find((m) => m.role === "assistant")?.content

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 12, height: "100%" }}>
      <Card style={{ padding: 12 }}>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          <Button
            onClick={() => run("summarize", "")}
            disabled={busy}
            aria-label="Summarize notes"
            tooltip="Summarize notes"
          >
            Summarize
          </Button>
          <Button
            onClick={() => run("flashcards", "")}
            disabled={busy}
            aria-label="Generate flashcards"
            tooltip="Generate flashcards"
          >
            Flashcards
          </Button>
          <Button onClick={() => run("quiz", "")} disabled={busy} aria-label="Quiz me" tooltip="Quiz me">
            Quiz me
          </Button>
          <Button
            onClick={() => {
              if (lastAssistant) insertIntoNote(lastAssistant)
            }}
            disabled={busy || !editor || !lastAssistant}
            aria-label="Insert last answer into note"
            tooltip={editor ? "Insert last answer into note" : "Editor not ready"}
          >
            Insert
          </Button>
        </div>
        <div style={{ marginTop: 10, fontSize: 12, opacity: 0.75, lineHeight: 1.35 }}>
          Tutor uses your note text as context. If your note is huge, it’s automatically truncated for the request.
        </div>
      </Card>

      <Card style={{ padding: 12, flex: 1, minHeight: 0, display: "flex", flexDirection: "column", gap: 10 }}>
        <div
          ref={listRef}
          style={{
            flex: 1,
            minHeight: 0,
            overflow: "auto",
            display: "flex",
            flexDirection: "column",
            gap: 10,
            paddingRight: 6,
          }}
        >
          {messages.length === 0 ? (
            <div style={{ opacity: 0.75, fontSize: 13, lineHeight: 1.4 }}>
              Ask anything about your notes. Example: “Explain this like I’m 12” or “Give me 3 practice problems and
              solutions.”
            </div>
          ) : (
            messages.map((m, idx) => (
              <div key={idx} style={{ display: "flex", justifyContent: m.role === "user" ? "flex-end" : "flex-start" }}>
                <div
                  style={{
                    maxWidth: "92%",
                    whiteSpace: "pre-wrap",
                    fontSize: 13,
                    lineHeight: 1.45,
                    padding: "10px 12px",
                    borderRadius: 12,
                    background: m.role === "user" ? "rgba(99,102,241,0.16)" : "rgba(255,255,255,0.06)",
                    border: "1px solid rgba(255,255,255,0.08)",
                  }}
                >
                  {m.content}
                </div>
              </div>
            ))
          )}

          {busy && (
            <div style={{ opacity: 0.75, fontSize: 13 }}>
              Thinking…
            </div>
          )}
        </div>

        {error && (
          <div style={{ color: "#ffb4b4", fontSize: 12, lineHeight: 1.35 }}>
            {error}
          </div>
        )}

        <form
          onSubmit={(e) => {
            e.preventDefault()
            const msg = input.trim()
            if (!msg || busy) return
            setInput("")
            run("chat", msg)
          }}
          style={{ display: "flex", gap: 8 }}
        >
          <Input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ask the tutor…"
            disabled={busy}
            aria-label="Tutor message"
          />
          <Button type="submit" disabled={busy || !input.trim()} aria-label="Send" tooltip="Send">
            Send
          </Button>
        </form>
      </Card>
    </div>
  )
}

