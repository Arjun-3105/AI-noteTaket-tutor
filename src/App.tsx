import { useMemo, useState } from "react"
import type { JSONContent } from "@tiptap/core"
import type { Editor as TiptapEditor } from "@tiptap/react"
import throttle from "lodash.throttle"

import Editor from "./components/Editor"
import { TutorPanel } from "./components/TutorPanel"

const NOTE_STORAGE_KEY = "ai-tutor.note.json.v1"

function App() {
  const [editor, setEditor] = useState<TiptapEditor | null>(null)
  const [noteText, setNoteText] = useState("")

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
    <div
      style={{
        width: "100%",
        minHeight: "100vh",
        padding: 16,
        display: "grid",
        gridTemplateColumns: "minmax(520px, 1fr) 420px",
        gap: 14,
      }}
    >
      <div style={{ minWidth: 0 }}>
        <Editor
          initialContent={initialContent}
          onEditorReady={setEditor}
          onNoteTextChange={setNoteText}
          onNoteJsonChange={persist}
        />
      </div>
      <div style={{ minWidth: 0, height: "calc(100vh - 32px)" }}>
        <TutorPanel editor={editor} noteText={noteText} />
      </div>
    </div>
  )
}

export default App
