import { useEffect, useRef } from "react"
import { Editor } from "@tiptap/react"

interface BlockMenuProps {
  editor: Editor | null
  position: { top: number; left: number } | null
  onClose: () => void
}

export function BlockMenu({ editor, position, onClose }: BlockMenuProps) {
  const menuRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        onClose()
      }
    }

    document.addEventListener("mousedown", handleClickOutside)
    return () => document.removeEventListener("mousedown", handleClickOutside)
  }, [onClose])

  if (!editor || !position) return null

  const blockOptions = [
    {
      label: "Paragraph",
      action: () => {
        editor.chain().focus().setParagraph().run()
        onClose()
      },
    },
    {
      label: "Heading 1",
      action: () => {
        editor.chain().focus().toggleHeading({ level: 1 }).run()
        onClose()
      },
    },
    {
      label: "Heading 2",
      action: () => {
        editor.chain().focus().toggleHeading({ level: 2 }).run()
        onClose()
      },
    },
    {
      label: "Heading 3",
      action: () => {
        editor.chain().focus().toggleHeading({ level: 3 }).run()
        onClose()
      },
    },
    {
      label: "Bullet List",
      action: () => {
        editor.chain().focus().toggleBulletList().run()
        onClose()
      },
    },
    {
      label: "Numbered List",
      action: () => {
        editor.chain().focus().toggleOrderedList().run()
        onClose()
      },
    },
    {
      label: "Task List",
      action: () => {
        editor.chain().focus().toggleTaskList().run()
        onClose()
      },
    },
    {
      label: "Quote",
      action: () => {
        editor.chain().focus().toggleBlockquote().run()
        onClose()
      },
    },
    {
      label: "Code Block",
      action: () => {
        editor.chain().focus().toggleCodeBlock().run()
        onClose()
      },
    },
    {
      label: "Divider",
      action: () => {
        editor.chain().focus().setHorizontalRule().run()
        onClose()
      },
    },
  ]

  return (
    <div
      ref={menuRef}
      className="block-menu"
      style={{
        position: "fixed",
        top: `${position.top}px`,
        left: `${position.left}px`,
        zIndex: 1000,
        backgroundColor: "white",
        border: "1px solid #e0e0e0",
        borderRadius: "8px",
        boxShadow: "0 4px 12px rgba(0, 0, 0, 0.15)",
        padding: "4px",
        minWidth: "200px",
      }}
    >
      {blockOptions.map((option) => (
        <button
          key={option.label}
          onClick={option.action}
          style={{
            width: "100%",
            padding: "8px 12px",
            textAlign: "left",
            border: "none",
            background: "transparent",
            cursor: "pointer",
            borderRadius: "4px",
            fontSize: "14px",
          }}
          onMouseEnter={(e) => {
            e.currentTarget.style.backgroundColor = "#f0f0f0"
          }}
          onMouseLeave={(e) => {
            e.currentTarget.style.backgroundColor = "transparent"
          }}
        >
          {option.label}
        </button>
      ))}
    </div>
  )
}
