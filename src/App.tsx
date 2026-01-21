import { useMemo, useState } from "react"
import type { JSONContent } from "@tiptap/core"
import type { Editor as TiptapEditor } from "@tiptap/react"
import throttle from "lodash.throttle"

import "./App.css"
import Editor from "./components/Editor"
import { TutorPanel } from "./components/TutorPanel"

const NOTE_STORAGE_KEY = "ai-tutor.note.json.v1"

function App() {
  const [editor, setEditor] = useState<TiptapEditor | null>(null)
  const [noteText, setNoteText] = useState("")
  const [tutorOpen, setTutorOpen] = useState(false)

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
      <aside className="sidebar" aria-label="Navigation">
        <div className="sidebarTop">
          <div className="brand">
            <div className="brandMark" aria-hidden="true" />
            <div className="brandText">
              <div className="brandName">Feynman</div>
              <div className="brandTag">AI Tutor</div>
            </div>
          </div>
          <button className="sidebarNewBtn" type="button">
            New
          </button>
        </div>

        <nav className="sidebarNav" aria-label="Primary">
          <button className="sidebarNavItem isActive" type="button">
            Home
          </button>
          <button className="sidebarNavItem" type="button">
            Communities
          </button>
          <button className="sidebarNavItem" type="button">
            Video Library
          </button>
          <button className="sidebarNavItem" type="button">
            Inbox
          </button>
        </nav>

        <div className="sidebarSection">
          <div className="sidebarSectionTitle">Your journals</div>
          <button className="sidebarJournal" type="button">
            My First Journal
          </button>
        </div>

        <div className="sidebarBottom">
          <button className="sidebarUpgrade" type="button">
            Upgrade
          </button>
          <div className="sidebarUser" aria-label="User">
            <div className="avatar" aria-hidden="true">
              a
            </div>
            <div className="sidebarUserMeta">
              <div className="sidebarUserName">arjun</div>
              <div className="sidebarUserPlan">Free</div>
            </div>
          </div>
        </div>
      </aside>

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
                onFocus={() => setTutorOpen(true)}
              />
              <button className="sendBtn" type="button" aria-label="Open AI window" onClick={() => setTutorOpen(true)}>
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
                <button className="chip" type="button" onClick={() => setTutorOpen(true)}>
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
              />
            </div>
          </div>
        </section>
      </main>

      <button className="tutorFab" type="button" onClick={() => setTutorOpen(true)} aria-label="Open AI tutor">
        AI
      </button>

      {tutorOpen && (
        <div
          className="tutorWindowBackdrop"
          role="presentation"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setTutorOpen(false)
          }}
        >
          <section className="tutorWindow" aria-label="AI tutor window">
            <header className="tutorWindowHeader">
              <div className="tutorWindowTitle">
                <div className="tutorDot" aria-hidden="true" />
                Tutor
              </div>
              <div className="tutorWindowHeaderActions">
                <button className="tutorHeaderBtn" type="button" onClick={() => setTutorOpen(false)} aria-label="Close">
                  ✕
                </button>
              </div>
            </header>
            <div className="tutorWindowBody">
              <TutorPanel editor={editor} noteText={noteText} />
            </div>
          </section>
        </div>
      )}
    </div>
  )
}

export default App
