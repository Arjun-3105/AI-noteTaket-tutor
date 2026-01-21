import { BlockEditor } from '@/components/tiptap-templates/block-editor/block-editor'
import type React from "react"

export default function Editor(props: React.ComponentProps<typeof BlockEditor>) {
  return <BlockEditor {...props} />
}
