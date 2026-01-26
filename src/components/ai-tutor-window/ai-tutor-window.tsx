import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from "react"
import type { Editor } from "@tiptap/react"
import { requestTutor } from "@/lib/tutor-api"
import "./ai-tutor-window.scss"

type AiTutorWindowProps = {
  open: boolean
  editor: Editor
  blockText: string
  blockEndPos: number
  initialQuestion?: string
  autoRun?: boolean
  onClose: () => void
}

function buildTutorMessage(args: { blockText: string; question: string }) {
  return `You are helping with a specific block from my notes.\n\nBlock:\n${args.blockText}\n\nQuestion:\n${args.question}`.trim()
}

export function AiTutorWindow({
  open,
  editor,
  blockText,
  blockEndPos,
  initialQuestion,
  autoRun,
  onClose,
}: AiTutorWindowProps) {
  const [question, setQuestion] = useState(initialQuestion ?? "")
  const [status, setStatus] = useState<"idle" | "loading" | "done" | "error">("idle")
  const [output, setOutput] = useState("")
  const [error, setError] = useState<string | null>(null)

  const textareaRef = useRef<HTMLTextAreaElement | null>(null)
  const abortRef = useRef<AbortController | null>(null)
  const streamTimerRef = useRef<number | null>(null)

  const canSend = useMemo(() => {
    return status !== "loading" && Boolean(question.trim()) && Boolean(blockText.trim())
  }, [status, question, blockText])

  const stopStreaming = () => {
    if (streamTimerRef.current !== null) {
      window.clearTimeout(streamTimerRef.current)
      streamTimerRef.current = null
    }
  }

  const abortRequest = () => {
    stopStreaming()
    abortRef.current?.abort()
    abortRef.current = null
  }

  const reset = () => {
    abortRequest()
    setStatus("idle")
    setOutput("")
    setError(null)
  }

  const resizeTextarea = () => {
    const el = textareaRef.current
    if (!el) return
    el.style.height = "0px"
    el.style.height = `${Math.min(el.scrollHeight, 160)}px`
  }

  useEffect(() => {
    if (!open) return
    resizeTextarea()
    textareaRef.current?.focus()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open])

  useEffect(() => {
    // When reopening with a different suggestion, update the prompt.
    if (!open) return
    setQuestion(initialQuestion ?? "")
    setStatus("idle")
    setOutput("")
    setError(null)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, initialQuestion, blockText, blockEndPos])

  useEffect(() => {
    if (!open) {
      abortRequest()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open])

  const simulateStreaming = (fullText: string) => {
    // Reveal progressively so the window expands while text "generates".
    setOutput("")
    let i = 0
    const total = fullText.length
    const step = Math.max(2, Math.floor(total / 240)) // ~240 ticks

    const tick = () => {
      i = Math.min(total, i + step)
      setOutput(fullText.slice(0, i))
      if (i < total) {
        streamTimerRef.current = window.setTimeout(tick, 18)
      } else {
        streamTimerRef.current = null
        setStatus("done")
      }
    }

    tick()
  }

  const submit = async () => {
    if (!question.trim()) return
    if (!blockText.trim()) {
      setStatus("error")
      setError("Add some text to the current block before asking AI.")
      return
    }

    abortRequest()
    const controller = new AbortController()
    abortRef.current = controller

    setStatus("loading")
    setError(null)
    setOutput("")

    try {
      const noteText = editor.getText()
      const { text } = await requestTutor({
        mode: "chat",
        message: buildTutorMessage({ blockText, question: question.trim() }),
        noteText,
        history: [],
        signal: controller.signal,
      })

      simulateStreaming(text)
    } catch (e) {
      if (e instanceof DOMException && e.name === "AbortError") return
      const msg = e instanceof Error ? e.message : "Tutor request failed."
      setStatus("error")
      setError(msg)
    } finally {
      abortRef.current = null
    }
  }

  const insertIntoNotes = () => {
    if (!output.trim()) return
    editor
      .chain()
      .focus()
      .setTextSelection(blockEndPos)
      .insertContent(`\n\nAI: ${output.trim()}\n`)
      .run()
  }

  const onKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) {
      e.preventDefault()
      void submit()
    }
  }

  useEffect(() => {
    if (!open) return
    if (!autoRun) return
    if (!question.trim()) return
    void submit()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, autoRun])

  if (!open) return null

  return (
    <div className="ai-tutor-window" role="dialog" aria-label="AI Tutor">
      <div className="ai-tutor-window__header">
        <div className="ai-tutor-window__title">
          <h3>AI Tutor</h3>
          <p>Ask about the current block • Ctrl/⌘ + Enter to send</p>
        </div>
        <button
          type="button"
          className="ai-tutor-window__close"
          aria-label="Close"
          onClick={() => {
            abortRequest()
            onClose()
          }}
        >
          ✕
        </button>
      </div>

      <div className="ai-tutor-window__body">
        <div className="ai-tutor-window__prompt">
          <textarea
            ref={textareaRef}
            className="ai-tutor-window__textarea"
            placeholder="Ask anything about this block…"
            value={question}
            onChange={(e) => {
              setQuestion(e.target.value)
              resizeTextarea()
            }}
            onKeyDown={onKeyDown}
          />

          <div className="ai-tutor-window__actions">
            {status === "loading" ? (
              <button
                type="button"
                className="ai-tutor-window__button"
                onClick={() => {
                  abortRequest()
                  setStatus("idle")
                }}
              >
                Stop
              </button>
            ) : (
              <button
                type="button"
                className="ai-tutor-window__button ai-tutor-window__button--primary"
                disabled={!canSend}
                onClick={() => void submit()}
                title={!blockText.trim() ? "Type something in the current block first." : undefined}
              >
                Send
              </button>
            )}
          </div>
        </div>

        {status === "error" && error && <div className="ai-tutor-window__error">{error}</div>}

        {(status === "loading" || status === "done") && (
          <div className="ai-tutor-window__output">{output || "Thinking…"}</div>
        )}
      </div>

      <div className="ai-tutor-window__footer">
        <div className="ai-tutor-window__muted">
          {blockText.trim()
            ? "Tip: you can keep writing while this window stays open."
            : "No block text detected yet — type in the editor first."}
        </div>

        <div style={{ display: "flex", gap: 8 }}>
          <button
            type="button"
            className="ai-tutor-window__button"
            disabled={!output.trim() || status === "loading"}
            onClick={insertIntoNotes}
          >
            Insert
          </button>
          <button
            type="button"
            className="ai-tutor-window__button"
            onClick={() => {
              reset()
            }}
          >
            Clear
          </button>
        </div>
      </div>
    </div>
  )
}

