import { useCallback, useEffect, useRef, useState } from "react"
import { EditorContent, EditorContext, useEditor } from "@tiptap/react"
import type { Editor } from "@tiptap/react"
import type { JSONContent } from "@tiptap/core"

// --- Tiptap Core Extensions ---
import { StarterKit } from "@tiptap/starter-kit"
import { Image } from "@tiptap/extension-image"
import { TaskItem, TaskList } from "@tiptap/extension-list"
import { TextAlign } from "@tiptap/extension-text-align"
import { Typography } from "@tiptap/extension-typography"
import { Highlight } from "@tiptap/extension-highlight"
import { Subscript } from "@tiptap/extension-subscript"
import { Superscript } from "@tiptap/extension-superscript"
import { Selection } from "@tiptap/extensions"

// --- Tiptap Node ---
import { ImageUploadNode } from "@/components/tiptap-node/image-upload-node/image-upload-node-extension"
import { HorizontalRule } from "@/components/tiptap-node/horizontal-rule-node/horizontal-rule-node-extension"
import { SlashCommand } from "@/components/tiptap-extension/slash-command-extension"

// --- UI Components ---
import {
  SlashMenu,
  type OpenAiFromSlashArgs,
  type SlashCommandItem,
} from "@/components/tiptap-ui/slash-menu/slash-menu"
import { BlockMenu } from "@/components/tiptap-ui/block-menu/block-menu"
import { DragHandle } from "@/components/tiptap-ui/drag-handle/drag-handle"
import { AiTutorWindow } from "@/components/ai-tutor-window/ai-tutor-window"

// --- Styles ---
import "@/components/tiptap-node/blockquote-node/blockquote-node.scss"
import "@/components/tiptap-node/code-block-node/code-block-node.scss"
import "@/components/tiptap-node/horizontal-rule-node/horizontal-rule-node.scss"
import "@/components/tiptap-node/list-node/list-node.scss"
import "@/components/tiptap-node/image-node/image-node.scss"
import "@/components/tiptap-node/heading-node/heading-node.scss"
import "@/components/tiptap-node/paragraph-node/paragraph-node.scss"
import "./block-editor.scss"

// --- Lib ---
import { handleImageUpload, MAX_FILE_SIZE } from "@/lib/tiptap-utils"

export type BlockEditorProps = {
  initialContent?: JSONContent
  onEditorReady?: (editor: Editor) => void
  onNoteTextChange?: (text: string) => void
  onNoteJsonChange?: (json: JSONContent) => void
  onOpenAiWindowReady?: (openAiWindow: () => void) => void
}

export function BlockEditor({
  initialContent,
  onEditorReady,
  onNoteTextChange,
  onNoteJsonChange,
  onOpenAiWindowReady,
}: BlockEditorProps) {
  const editorRef = useRef<HTMLDivElement>(null)
  const [slashMenuOpen, setSlashMenuOpen] = useState(false)
  const [slashQuery, setSlashQuery] = useState("")
  const [slashPosition, setSlashPosition] = useState<{ top: number; left: number } | null>(null)
  const [blockMenuOpen, setBlockMenuOpen] = useState(false)
  const [blockMenuPosition, setBlockMenuPosition] = useState<{ top: number; left: number } | null>(null)
  const [dragHandlePosition, setDragHandlePosition] = useState<{ top: number; left: number } | null>(null)
  const [aiWindowOpen, setAiWindowOpen] = useState(false)
  const [aiBlockText, setAiBlockText] = useState("")
  const [aiBlockEndPos, setAiBlockEndPos] = useState(0)
  const [aiInitialQuestion, setAiInitialQuestion] = useState<string | undefined>(undefined)
  const [aiAutoRun, setAiAutoRun] = useState(false)

  const editor = useEditor({
    immediatelyRender: true,
    editorProps: {
      attributes: {
        autocomplete: "off",
        autocorrect: "off",
        autocapitalize: "off",
        "aria-label": "Block-based editor, type / to insert blocks",
        class: "block-editor",
      },
      handleKeyDown: (_view, event) => {
        // Close slash menu on escape
        if (event.key === "Escape") {
          if (slashMenuOpen) {
            setSlashMenuOpen(false)
            return true
          }
        }

        return false
      },
    },
    extensions: [
      StarterKit.configure({
        horizontalRule: false,
        link: {
          openOnClick: false,
          enableClickSelection: true,
        },
      }),
      HorizontalRule,
      TextAlign.configure({ types: ["heading", "paragraph"] }),
      TaskList,
      TaskItem.configure({ nested: true }),
      Highlight.configure({ multicolor: true }),
      Image,
      Typography,
      Superscript,
      Subscript,
      Selection,
      SlashCommand,
      ImageUploadNode.configure({
        accept: "image/*",
        maxSize: MAX_FILE_SIZE,
        limit: 3,
        upload: handleImageUpload,
        onError: (error) => console.error("Upload failed:", error),
      }),
    ],
    content:
      initialContent ?? ({
        type: "doc",
        content: [{ type: "paragraph" }],
      } satisfies JSONContent),
    onUpdate: ({ editor }) => {
      // Check for slash command
      const { selection } = editor.state
      const { $from } = selection
      
      // Get text from the current block
      const blockNode = $from.node($from.depth)
      const blockText = blockNode.textContent || ""
      const posInBlock = $from.pos - $from.start($from.depth)
      const textBeforeCursor = blockText.slice(0, posInBlock)
      
      // Check if text before cursor ends with "/" (at start of block or after space)
      const lastChar = textBeforeCursor.slice(-1)
      const secondLastChar = textBeforeCursor.slice(-2, -1)
      
      if (lastChar === "/" && (textBeforeCursor.length === 1 || secondLastChar === " ")) {
        // Extract query after the slash
        const query = blockText.slice(posInBlock).split(/\s/)[0] || ""
        if (!slashMenuOpen) {
          setSlashMenuOpen(true)
          setSlashQuery(query)
          updateSlashMenuPosition(editor)
        } else {
          setSlashQuery(query)
        }
      } else if (slashMenuOpen) {
        // Check if we're still in a slash command context
        const slashIndex = textBeforeCursor.lastIndexOf("/")
        if (slashIndex === -1 || (slashIndex > 0 && textBeforeCursor[slashIndex - 1] !== " ")) {
          setSlashMenuOpen(false)
        } else {
          // Update query
          const query = blockText.slice(posInBlock).split(/\s/)[0] || ""
          setSlashQuery(query)
        }
      }

      // Emit note updates (for persistence + tutor context)
      onNoteTextChange?.(editor.getText())
      onNoteJsonChange?.(editor.getJSON() as JSONContent)
    },
    onSelectionUpdate: ({ editor }) => {
      updateBlockMenuPosition(editor)
      updateDragHandlePosition(editor)
    },
  })

  const updateSlashMenuPosition = (editor: Editor) => {
    if (!editor.view.dom) return

    const { selection } = editor.state
    const { $from } = selection
    const coords = editor.view.coordsAtPos($from.pos)

    setSlashPosition({
      top: coords.top + 20,
      left: coords.left,
    })
  }

  const updateBlockMenuPosition = (editor: Editor) => {
    if (!editor.view.dom) return

    const { selection } = editor.state
    if (selection.empty) {
      setBlockMenuOpen(false)
      return
    }

    const { $from } = selection
    const coords = editor.view.coordsAtPos($from.pos)

    setBlockMenuPosition({
      top: coords.top - 10,
      left: coords.left - 200,
    })
    setBlockMenuOpen(true)
  }

  const updateDragHandlePosition = (editor: Editor) => {
    if (!editor.view.dom) return

    const { selection } = editor.state
    const { $from } = selection

    // Find the block node
    const blockPos = $from.before($from.depth)
    const blockNode = $from.node($from.depth)

    if (blockNode.isBlock) {
      const coords = editor.view.coordsAtPos(blockPos)
      setDragHandlePosition({
        top: coords.top,
        left: coords.left - 30,
      })
    }
  }

  const handleSlashCommand = (command: SlashCommandItem) => {
    if (!editor) return

    const { selection } = editor.state
    const { $from } = selection
    
    // Get the current block text
    const blockNode = $from.node($from.depth)
    const blockText = blockNode.textContent || ""
    const posInBlock = $from.pos - $from.start($from.depth)
    const textBeforeCursor = blockText.slice(0, posInBlock)
    
    // Find where the slash command starts
    const slashIndex = textBeforeCursor.lastIndexOf("/")
    if (slashIndex !== -1) {
      // Delete from the slash to the cursor position
      const startPos = $from.start($from.depth) + slashIndex
      const endPos = $from.pos
      editor.chain().focus().deleteRange({ from: startPos, to: endPos }).run()
    }

    // Execute the command
    command.command(editor)
    setSlashMenuOpen(false)
  }

  const handleOpenAiFromSlash = (args: OpenAiFromSlashArgs) => {
    setAiBlockText(args.blockText)
    setAiBlockEndPos(args.blockEndPos)
    setAiInitialQuestion(args.initialQuestion)
    setAiAutoRun(Boolean(args.autoRun))
    setAiWindowOpen(true)
  }

  const openAiWindow = useCallback(() => {
    if (!editor) {
      // Editor not ready yet, but still open the window with empty state
      setAiBlockText("")
      setAiBlockEndPos(0)
      setAiInitialQuestion("")
      setAiAutoRun(false)
      setAiWindowOpen(true)
      return
    }
    try {
      const { $from } = editor.state.selection
      const depth = $from.depth
      const node = $from.node(depth)
      const blockText = (node?.textContent ?? "").trim()
      const blockEndPos = $from.end(depth)
      setAiBlockText(blockText)
      setAiBlockEndPos(blockEndPos)
      setAiInitialQuestion("")
      setAiAutoRun(false)
      setAiWindowOpen(true)
    } catch (e) {
      // Fallback if selection is invalid
      setAiBlockText("")
      setAiBlockEndPos(0)
      setAiInitialQuestion("")
      setAiAutoRun(false)
      setAiWindowOpen(true)
    }
  }, [editor])

  // Focus editor when it's ready
  useEffect(() => {
    if (editor) {
      editor.commands.focus()
      onEditorReady?.(editor)
      onNoteTextChange?.(editor.getText())
      onNoteJsonChange?.(editor.getJSON() as JSONContent)
    }
  }, [editor, onEditorReady, onNoteJsonChange, onNoteTextChange])

  // Expose openAiWindow function to parent whenever editor or function changes
  useEffect(() => {
    if (editor && onOpenAiWindowReady) {
      onOpenAiWindowReady(openAiWindow)
    }
  }, [editor, openAiWindow, onOpenAiWindowReady])

  // Handle block hover for drag handle
  useEffect(() => {
    if (!editor || !editorRef.current) return

    const handleMouseMove = (event: MouseEvent) => {
      const target = event.target as HTMLElement
      const blockElement = target.closest("[data-type]")
      
      if (blockElement) {
        try {
          const pos = editor.view.posAtDOM(blockElement, 0)
          if (pos !== null && pos >= 0) {
            const coords = editor.view.coordsAtPos(pos)
            setDragHandlePosition({
              top: coords.top,
              left: coords.left - 30,
            })
          }
        } catch {
          // Ignore positioning errors
        }
      }
    }

    editorRef.current.addEventListener("mousemove", handleMouseMove)
    return () => {
      editorRef.current?.removeEventListener("mousemove", handleMouseMove)
    }
  }, [editor])

  if (!editor) {
    return (
      <div style={{ 
        padding: '20px', 
        color: 'inherit',
        textAlign: 'center' 
      }}>
        Loading editor...
      </div>
    )
  }

  return (
    <div className="block-editor-wrapper" ref={editorRef}>
      <EditorContext.Provider value={{ editor }}>
        <EditorContent editor={editor} className="block-editor-content" />
        
        {slashMenuOpen && slashPosition && (
          <div
            style={{
              position: "fixed",
              top: `${slashPosition.top}px`,
              left: `${slashPosition.left}px`,
            }}
          >
            <SlashMenu
              editor={editor}
              query={slashQuery}
              onSelect={handleSlashCommand}
              onOpenAi={handleOpenAiFromSlash}
            />
          </div>
        )}

        {blockMenuOpen && blockMenuPosition && (
          <BlockMenu
            editor={editor}
            position={blockMenuPosition}
            onClose={() => setBlockMenuOpen(false)}
          />
        )}

        {dragHandlePosition && (
          <DragHandle
            editor={editor}
            position={dragHandlePosition}
            onDragStart={(e) => {
              // Drag functionality can be implemented here
              e.preventDefault()
            }}
          />
        )}

        <AiTutorWindow
          open={aiWindowOpen}
          editor={editor}
          blockText={aiBlockText}
          blockEndPos={aiBlockEndPos}
          initialQuestion={aiInitialQuestion}
          autoRun={aiAutoRun}
          onClose={() => setAiWindowOpen(false)}
        />
      </EditorContext.Provider>
    </div>
  )
}
