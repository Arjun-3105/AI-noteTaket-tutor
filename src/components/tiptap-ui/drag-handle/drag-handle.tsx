import { Editor } from "@tiptap/react"

interface DragHandleProps {
  editor: Editor | null
  position: { top: number; left: number } | null
  onDragStart: (event: React.DragEvent) => void
}

export function DragHandle({
  editor,
  position,
  onDragStart,
}: DragHandleProps) {
  if (!editor || !position) return null

  return (
    <div
      className="drag-handle"
      draggable
      onDragStart={onDragStart}
      style={{
        position: "fixed",
        top: `${position.top}px`,
        left: `${position.left}px`,
        zIndex: 1000,
        width: "24px",
        height: "24px",
        cursor: "grab",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        color: "#999",
        fontSize: "18px",
        userSelect: "none",
      }}
      onMouseEnter={(e) => {
        e.currentTarget.style.color = "#666"
      }}
      onMouseLeave={(e) => {
        e.currentTarget.style.color = "#999"
      }}
    >
      ⋮⋮
    </div>
  )
}
