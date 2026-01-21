import { useEffect, useRef, useState } from "react"
import { Editor } from "@tiptap/react"
import { useMenuNavigation } from "@/hooks/use-menu-navigation"
import { requestTutor } from "@/lib/tutor-api"
import "./slash-menu.scss"

export interface SlashCommandItem {
  title: string
  description: string
  icon?: React.ReactNode
  command: (editor: Editor) => void
  keywords?: string[]
}

function getCurrentBlockInfo(editor: Editor) {
  const { $from } = editor.state.selection
  const depth = $from.depth
  const node = $from.node(depth)
  const blockText = (node?.textContent ?? "").trim()
  const blockEndPos = $from.end(depth)
  return { blockText, blockEndPos }
}

async function runBlockTutor(args: { editor: Editor; question: string }) {
  const { editor, question } = args
  const { blockText, blockEndPos } = getCurrentBlockInfo(editor)
  const noteText = editor.getText()

  if (!blockText) {
    // Nothing meaningful to ask about; avoid confusing empty requests.
    return
  }

  // Insert a placeholder right under the current block so users get feedback.
  const placeholder = "AI: Thinking…"
  editor
    .chain()
    .focus()
    .setTextSelection(blockEndPos)
    .insertContent(`\n\n${placeholder}\n`)
    .run()

  try {
    const { text } = await requestTutor({
      mode: "chat",
      message: `You are helping with a specific block from my notes.\n\nBlock:\n${blockText}\n\nQuestion:\n${question}`.trim(),
      noteText,
      history: [],
    })

    // Find and replace the placeholder in the actual document (ProseMirror positions).
    let from: number | null = null
    let to: number | null = null
    editor.state.doc.descendants((node, pos) => {
      if (from !== null) return false
      if (!node.isText) return
      const nodeText = node.text ?? ""
      const idx = nodeText.lastIndexOf(placeholder)
      if (idx === -1) return
      from = pos + idx
      to = from + placeholder.length
      return false
    })

    if (from !== null && to !== null) {
      editor.chain().focus().deleteRange({ from, to }).insertContentAt(from, `AI: ${text}`).run()
      return
    }

    // Fallback: just insert the answer at the cursor.
    editor.chain().focus().insertContent(`\n\nAI: ${text}\n`).run()
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Tutor request failed."
    editor.chain().focus().insertContent(`\n\nAI error: ${msg}\n`).run()
  }
}

async function runBlockTutorWithChoice(args: { editor: Editor; question: string }) {
  const { editor, question } = args
  const { blockText } = getCurrentBlockInfo(editor)
  const noteText = editor.getText()

  if (!question.trim()) return

  try {
    const { text } = await requestTutor({
      mode: "chat",
      message: `You are helping with a specific block from my notes.\n\nBlock:\n${blockText}\n\nQuestion:\n${question}`.trim(),
      noteText,
      history: [],
    })

    const preview = `AI: ${text}`
    const shouldInsert = window.confirm(
      `AI generated this response:\n\n${text}\n\nDo you want to insert it into your notes?`
    )

    if (shouldInsert) {
      editor.chain().focus().insertContent(`\n\n${preview}\n`).run()
    } else {
      window.alert(`AI response (not inserted):\n\n${text}`)
    }
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Tutor request failed."
    window.alert(`AI error: ${msg}`)
  }
}

const defaultCommands: SlashCommandItem[] = [
  {
    title: "Ask AI about this block",
    description: "Ask a question about the current block",
    command: (editor) => {
      const { blockText } = getCurrentBlockInfo(editor)
      const q = window.prompt(
        "Ask a question about this block:",
        blockText ? "Can you explain this in simpler terms?" : ""
      )
      if (!q || !q.trim()) return
      void runBlockTutor({ editor, question: q.trim() })
    },
    keywords: ["ai", "ask", "tutor", "question", "help", "doubt"],
  },
  {
    title: "AI pop-up (insert optional)",
    description: "Ask AI in a pop-up and choose to insert or not",
    command: (editor) => {
      const { blockText } = getCurrentBlockInfo(editor)
      const q = window.prompt(
        "Ask AI. You can choose whether to insert the answer:",
        blockText ? "Give me a brief rewrite of this block." : ""
      )
      if (!q || !q.trim()) return
      void runBlockTutorWithChoice({ editor, question: q.trim() })
    },
    keywords: ["ai", "popup", "insert", "choose", "tutor", "modal"],
  },
  {
    title: "AI: Explain this block",
    description: "Get a clear explanation of the current block",
    command: (editor) => {
      void runBlockTutor({ editor, question: "Explain this clearly and step-by-step." })
    },
    keywords: ["ai", "explain", "tutor", "help"],
  },
  {
    title: "AI: Give examples",
    description: "Generate examples based on this block",
    command: (editor) => {
      void runBlockTutor({ editor, question: "Give 2–3 concrete examples based on this block." })
    },
    keywords: ["ai", "examples", "practice", "tutor"],
  },
  {
    title: "Heading 1",
    description: "Big section heading",
    command: (editor) => {
      editor.chain().focus().toggleHeading({ level: 1 }).run()
    },
    keywords: ["h1", "heading", "title"],
  },
  {
    title: "Heading 2",
    description: "Medium section heading",
    command: (editor) => {
      editor.chain().focus().toggleHeading({ level: 2 }).run()
    },
    keywords: ["h2", "heading", "subtitle"],
  },
  {
    title: "Heading 3",
    description: "Small section heading",
    command: (editor) => {
      editor.chain().focus().toggleHeading({ level: 3 }).run()
    },
    keywords: ["h3", "heading"],
  },
  {
    title: "Bullet List",
    description: "Create a bulleted list",
    command: (editor) => {
      editor.chain().focus().toggleBulletList().run()
    },
    keywords: ["ul", "bullet", "list"],
  },
  {
    title: "Numbered List",
    description: "Create a numbered list",
    command: (editor) => {
      editor.chain().focus().toggleOrderedList().run()
    },
    keywords: ["ol", "numbered", "list"],
  },
  {
    title: "Task List",
    description: "Create a task list",
    command: (editor) => {
      editor.chain().focus().toggleTaskList().run()
    },
    keywords: ["todo", "task", "checkbox"],
  },
  {
    title: "Quote",
    description: "Create a quote block",
    command: (editor) => {
      editor.chain().focus().toggleBlockquote().run()
    },
    keywords: ["quote", "blockquote"],
  },
  {
    title: "Code Block",
    description: "Create a code block",
    command: (editor) => {
      editor.chain().focus().toggleCodeBlock().run()
    },
    keywords: ["code", "pre"],
  },
  {
    title: "Divider",
    description: "Insert a horizontal divider",
    command: (editor) => {
      editor.chain().focus().setHorizontalRule().run()
    },
    keywords: ["hr", "divider", "line"],
  },
]

interface SlashMenuProps {
  editor: Editor | null
  query: string
  onSelect: (command: SlashCommandItem) => void
}

export function SlashMenu({ editor, query, onSelect }: SlashMenuProps) {
  const [filteredCommands, setFilteredCommands] = useState(defaultCommands)
  const menuRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!query) {
      setFilteredCommands(defaultCommands)
      return
    }

    const lowerQuery = query.toLowerCase()
    const filtered = defaultCommands.filter((cmd) => {
      const titleMatch = cmd.title.toLowerCase().includes(lowerQuery)
      const descMatch = cmd.description.toLowerCase().includes(lowerQuery)
      const keywordMatch = cmd.keywords?.some((kw) =>
        kw.toLowerCase().includes(lowerQuery)
      )
      return titleMatch || descMatch || keywordMatch
    })

    setFilteredCommands(filtered.length > 0 ? filtered : defaultCommands)
  }, [query])

  const { selectedIndex, setSelectedIndex } = useMenuNavigation({
    items: filteredCommands,
    onSelect: (item) => {
      onSelect(item)
    },
  })

  if (!editor) return null

  return (
    <div
      ref={menuRef}
      className="slash-menu"
      style={{
        position: "relative",
        zIndex: 1000,
        backgroundColor: "var(--slash-menu-bg, #ffffff)",
        border: "1px solid var(--slash-menu-border, #e0e0e0)",
        borderRadius: "8px",
        boxShadow: "0 4px 12px rgba(0, 0, 0, 0.15)",
        padding: "4px",
        minWidth: "280px",
        maxHeight: "300px",
        overflowY: "auto",
        color: "var(--slash-menu-text, #111827)",
      }}
    >
      {filteredCommands.map((command, index) => (
        <div
          key={command.title}
          className={`slash-menu-item ${index === selectedIndex ? "selected" : ""}`}
          onClick={() => onSelect(command)}
          onMouseEnter={() => setSelectedIndex(index)}
          style={{
            padding: "8px 12px",
            cursor: "pointer",
            borderRadius: "4px",
            backgroundColor:
              index === selectedIndex
                ? "var(--slash-menu-hover, #f0f0f0)"
                : "transparent",
            display: "flex",
            flexDirection: "column",
            gap: "4px",
          }}
        >
          <div style={{ fontWeight: 500, fontSize: "14px" }}>{command.title}</div>
          <div
            style={{
              fontSize: "12px",
              color: "var(--slash-menu-subtext, #4b5563)",
            }}
          >
            {command.description}
          </div>
        </div>
      ))}
    </div>
  )
}
