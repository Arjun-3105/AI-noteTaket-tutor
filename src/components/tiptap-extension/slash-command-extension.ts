import { Extension } from "@tiptap/core"
import { Plugin, PluginKey } from "@tiptap/pm/state"
import { Decoration, DecorationSet } from "@tiptap/pm/view"

export interface SlashCommandOptions {
  suggestion: {
    char: string
    allowSpaces: boolean
    allowedPrefixes: string[] | null
    startOfLine: boolean
  }
}

export const SlashCommand = Extension.create<SlashCommandOptions>({
  name: "slashCommand",

  addOptions() {
    return {
      suggestion: {
        char: "/",
        allowSpaces: false,
        allowedPrefixes: [" "],
        startOfLine: false,
      },
    }
  },

  addProseMirrorPlugins() {
    return [
      new Plugin({
        key: new PluginKey("slashCommand"),
        props: {
          decorations: (state) => {
            const { selection } = state
            const { $from } = selection
            const node = $from.node()
            const textContent = node.textContent || ""
            const offset = $from.parentOffset
            const textBefore = textContent.slice(0, offset)
            const textAfter = textContent.slice(offset)
            const text = textBefore + textAfter

            if (text.startsWith(this.options.suggestion.char)) {
              const deco = Decoration.inline(
                $from.start() - textBefore.length,
                $from.start() - textBefore.length + this.options.suggestion.char.length,
                {
                  class: "slash-command-trigger",
                }
              )
              return DecorationSet.create(state.doc, [deco])
            }

            return DecorationSet.empty
          },
        },
      }),
    ]
  },
})
