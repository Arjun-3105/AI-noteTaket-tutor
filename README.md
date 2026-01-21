# AI Tutor (Vite + React + TypeScript)

AI Tutor is a Vite + React + TypeScript app that ships a **Tiptap-based block editor** (slash commands, block menu, drag handle, image upload placeholder).

## Quick start

### Prerequisites

- Node.js (recommended: latest LTS)
- npm (ships with Node)

### Configure the tutor (optional)

This app includes a small local API server (`server/index.js`) that powers the tutor panel.

- If you want to run without an API key: copy `env.example` to `.env` and keep `AI_TUTOR_MOCK=1`
- If you want real AI via OpenRouter: set `OPENROUTER_API_KEY` (recommended). The server defaults to OpenRouter + model `meta-llama/llama-3.3-70b-instruct:free`.
  - Optional: `OPENROUTER_SITE_URL`, `OPENROUTER_APP_NAME`
  - Optional overrides: `OPENAI_MODEL`, `OPENAI_BASE_URL`

### Install

```bash
cd AI-Tutor
npm install
```

### Run (dev)

```bash
npm run dev
```

This starts **both** the API server and the Vite client. Vite will print the local URL (typically `http://localhost:5173`).

### Build / preview

```bash
npm run build
npm run preview
```

## Scripts

- **`npm run dev`**: start the dev server
- **`npm run build`**: typecheck + production build (`tsc -b && vite build`)
- **`npm run preview`**: serve the production build locally
- **`npm run lint`**: run ESLint

## Project structure (high level)

Most code lives under `src/`:

- **`src/main.tsx`**: React entrypoint (`createRoot(...).render(<App />)`)
- **`src/App.tsx`**: app shell; renders the editor component
- **`src/components/Editor.tsx`**: tiny wrapper that renders the block editor template
- **`src/components/tiptap-templates/block-editor/`**: the main block editor implementation
  - **`block-editor.tsx`**: editor setup (`useEditor`), menus, drag handle
  - **`block-editor.scss`**: editor layout/styles
- **`src/components/tiptap-extension/`**: custom ProseMirror/Tiptap extensions
  - **`slash-command-extension.ts`**: highlights `/` trigger (decorations plugin)
- **`src/components/tiptap-node/`**: custom nodes and node extensions (image upload, hr, etc.)
- **`src/components/tiptap-ui/`** and **`src/components/tiptap-ui-primitive/`**: UI components (menus, buttons, popovers)
- **`src/lib/tiptap-utils.ts`**: shared helper utilities (image upload stub, selection helpers, shortcut formatting, etc.)
- **`src/index.css`**: global styles

## Path alias (`@/`)

This repo uses the `@/` alias to point to `src/`.

- **Vite**: configured in `vite.config.ts` under `resolve.alias`
- **TypeScript**: configured in `tsconfig.json` / `tsconfig.app.json` using `compilerOptions.paths`

Example:

```ts
import { BlockEditor } from "@/components/tiptap-templates/block-editor/block-editor"
```

## The editor: how it works

### Rendering flow

- `src/App.tsx` renders `src/components/Editor.tsx`
- `Editor.tsx` renders `BlockEditor`
- `BlockEditor` uses `@tiptap/react` `useEditor()` and mounts `EditorContent`

### Key UI pieces

- **Slash menu**: opened when the current block is in a “slash command context”; positioned with `coordsAtPos(...)`.
- **Block menu**: shown for non-empty selections; positioned near the selection.
- **Drag handle**: positioned near the current block; currently prevents default drag behavior (stub for future implementation).

### Image upload behavior

`src/lib/tiptap-utils.ts` provides `handleImageUpload(...)`, which currently simulates progress and returns a placeholder URL:

- Returned URL: `"/images/tiptap-ui-placeholder-image.jpg"`

If you want real uploads, replace the stub implementation with your API call and return the uploaded image URL.

## Styling notes

The editor styles live in `src/components/tiptap-templates/block-editor/block-editor.scss`. Global layout is controlled in `src/index.css`.

If you see a “black page”, it can be either:

- **App content not rendering due to a runtime error**, or
- **Content rendered but not visible** (e.g., CSS layout centering, zero height/width, or colors blending into the background)

## Troubleshooting

### “Blank / black page” in the browser

1. **Open DevTools → Console** and look for a red error (this is the fastest signal).
2. **Check the terminal running `npm run dev`** for compile/runtime errors.
3. **Try a production build** (catches TypeScript issues that dev mode may not block on):

```bash
cd AI-Tutor
npm run build
```

Common causes we’ve already addressed in this repo:

- **TypeScript errors** preventing build (e.g. invalid ProseMirror APIs, unused imports)
- **Layout CSS** accidentally hiding the app (e.g., `body { display: flex; place-items: center; }` + missing root sizing)

### Windows PowerShell note

PowerShell does not support `&&` the same way bash does in older contexts. Prefer:

```powershell
cd AI-Tutor
npm run build
```

## Tech stack

- **React 19**
- **Vite**
- **TypeScript**
- **Tiptap v3** (`@tiptap/react`, `@tiptap/core`, extensions)
- **Radix UI** (popover/dropdown primitives)

## Next steps / ideas

- Implement real drag-and-drop block reordering
- Replace the image upload stub with a real backend
- Add persistence (save/load document JSON) and/or export (HTML/Markdown)
