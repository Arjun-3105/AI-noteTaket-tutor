import { useMemo, useRef, useState } from "react"
import type { JSONContent } from "@tiptap/core"
import type { Editor as TiptapEditor } from "@tiptap/react"
import throttle from "lodash.throttle"

import "./App.css"
import Editor from "./components/Editor"

const NOTE_STORAGE_KEY = "ai-tutor.note.json.v1"

function App() {
  const [_editor, setEditor] = useState<TiptapEditor | null>(null)
  const [_noteText, setNoteText] = useState("")
  const openAiWindowRef = useRef<(() => void) | null>(null)
  
  const handleOpenAiWindowReady = (fn: () => void) => {
    openAiWindowRef.current = fn
  }
  
  const openAiWindow = () => {
    if (openAiWindowRef.current) {
      openAiWindowRef.current()
    }
  }

  const initialContent = useMemo<JSONContent | undefined>(() => {
    try {
      const raw = localStorage.getItem(NOTE_STORAGE_KEY)
      if (!raw) return undefined
      const parsed = JSON.parse(raw) as JSONContent
      if (!parsed || typeof parsed !== "object") return undefined
      return parsed
    } catch {
      return undefined
    }
  }, [])

  const persist = useMemo(
    () =>
      throttle((json: JSONContent) => {
        try {
          localStorage.setItem(NOTE_STORAGE_KEY, JSON.stringify(json))
        } catch {
          // ignore quota / serialization issues
        }
      }, 600),
    []
  )

  return (
    <div className="appShell">
      <main className="content">
        <header className="topbar" aria-label="Top bar">
          <div className="docTitle">
            <div className="docIcon" aria-hidden="true" />
            <div>
              <div className="docTitleLine">My First Journal</div>
              <div className="docSubtitle">Start with a concept, get explanations, quizzes, and flashcards.</div>
            </div>
          </div>
          <div className="topbarActions">
            <div className="searchPill" role="search">
              <span className="searchIcon" aria-hidden="true" />
              <input
                className="searchInput"
                placeholder="Ask to explain a concept"
                aria-label="Ask to explain a concept"
                onFocus={openAiWindow}
              />
              <button className="sendBtn" type="button" aria-label="Open AI window" onClick={openAiWindow}>
                ↑
              </button>
            </div>
            <button className="shareBtn" type="button">
              Share
            </button>
          </div>
        </header>

        <section className="workspace" aria-label="Workspace">
          <div className="editorCard">
            <div className="editorChrome">
              <div className="editorHint">Start writing or type “/” to see commands…</div>
              <div className="editorQuickActions" aria-label="Quick actions">
                <button className="chip" type="button" onClick={openAiWindow}>
                  Ask tutor
                </button>
                <button className="chip" type="button">
                  Generate video
                </button>
                <button className="chip" type="button">
                  Flashcards
                </button>
                <button className="chip" type="button">
                  Practice problems
                </button>
              </div>
            </div>
            <div className="editorBody">
              <Editor
                initialContent={initialContent}
                onEditorReady={setEditor}
                onNoteTextChange={setNoteText}
                onNoteJsonChange={persist}
                onOpenAiWindowReady={handleOpenAiWindowReady}
              />
            </div>
          </div>
        </section>
      </main>

      <button className="tutorFab" type="button" onClick={openAiWindow} aria-label="Open AI tutor">
        AI
      </button>
    </div>
  )
}

export default App
