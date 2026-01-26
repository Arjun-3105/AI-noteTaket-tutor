import { useEffect, useMemo, useRef, useState } from "react"
import { Editor } from "@tiptap/react"
import { useMenuNavigation } from "@/hooks/use-menu-navigation"
import "./slash-menu.scss"

export interface SlashCommandItem {
  title: string
  description: string
  icon?: React.ReactNode
  command: (editor: Editor) => void
  keywords?: string[]
}

export type OpenAiFromSlashArgs = {
  editor: Editor
  blockText: string
  blockEndPos: number
  initialQuestion?: string
  autoRun?: boolean
}

function getCurrentBlockInfo(editor: Editor) {
  const { $from } = editor.state.selection
  const depth = $from.depth
  const node = $from.node(depth)
  const blockText = (node?.textContent ?? "").trim()
  const blockEndPos = $from.end(depth)
  return { blockText, blockEndPos }
}

function buildCommands(args: { openAi: (args: OpenAiFromSlashArgs) => void }): SlashCommandItem[] {
  return [
    {
      title: "Ask AI about this block",
      description: "Open a separate AI window for this block",
      command: (editor) => {
        const { blockText, blockEndPos } = getCurrentBlockInfo(editor)
        args.openAi({
          editor,
          blockText,
          blockEndPos,
          initialQuestion: blockText ? "Can you explain this in simpler terms?" : "",
          autoRun: false,
        })
      },
      keywords: ["ai", "ask", "tutor", "question", "help", "doubt"],
    },
    {
      title: "AI pop-up (insert optional)",
      description: "Ask AI in a separate window and optionally insert",
      command: (editor) => {
        const { blockText, blockEndPos } = getCurrentBlockInfo(editor)
        args.openAi({
          editor,
          blockText,
          blockEndPos,
          initialQuestion: blockText ? "Give me a brief rewrite of this block." : "",
          autoRun: false,
        })
      },
      keywords: ["ai", "popup", "insert", "choose", "tutor", "window"],
    },
    {
      title: "AI: Explain this block",
      description: "Generate a clear explanation in the AI window",
      command: (editor) => {
        const { blockText, blockEndPos } = getCurrentBlockInfo(editor)
        args.openAi({
          editor,
          blockText,
          blockEndPos,
          initialQuestion: "Explain this clearly and step-by-step.",
          autoRun: true,
        })
      },
      keywords: ["ai", "explain", "tutor", "help"],
    },
    {
      title: "AI: Give examples",
      description: "Generate examples in the AI window",
      command: (editor) => {
        const { blockText, blockEndPos } = getCurrentBlockInfo(editor)
        args.openAi({
          editor,
          blockText,
          blockEndPos,
          initialQuestion: "Give 2–3 concrete examples based on this block.",
          autoRun: true,
        })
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
}

interface SlashMenuProps {
  editor: Editor | null
  query: string
  onSelect: (command: SlashCommandItem) => void
  onOpenAi: (args: OpenAiFromSlashArgs) => void
}

export function SlashMenu({ editor, query, onSelect, onOpenAi }: SlashMenuProps) {
  const allCommands = useMemo(() => buildCommands({ openAi: onOpenAi }), [onOpenAi])
  const [filteredCommands, setFilteredCommands] = useState(allCommands)
  const menuRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!query) {
      setFilteredCommands(allCommands)
      return
    }

    const lowerQuery = query.toLowerCase()
    const filtered = allCommands.filter((cmd) => {
      const titleMatch = cmd.title.toLowerCase().includes(lowerQuery)
      const descMatch = cmd.description.toLowerCase().includes(lowerQuery)
      const keywordMatch = cmd.keywords?.some((kw) =>
        kw.toLowerCase().includes(lowerQuery)
      )
      return titleMatch || descMatch || keywordMatch
    })

    setFilteredCommands(filtered.length > 0 ? filtered : allCommands)
  }, [query, allCommands])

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
