# SynTextEditor documentation

`@syntext/react` — a rich text editor for React and Next.js whose document is data, not HTML.

| Page | What's in it |
|---|---|
| [Getting started](getting-started.md) | Install, the two stylesheets, a first editor, showing documents, Next.js and server rendering |
| [Configuration](configuration.md) | Every option of `useSynTextEditor(config)`, with defaults |
| [Theming](theming.md) | Every `--se-*` variable with its light, dark, compact and comfortable values; theme modes, density, wrapper-class themes, Tailwind |
| [Customization](customization.md) | Presets and formats, toolbar layouts and tool ids, building your own toolbar, per-part classes and styles, palettes, custom web fonts (`fonts: { add }`, `src`), the class-name reference |
| [Your own components](components.md) | Every UI part as a replaceable slot: wrap the default or draw your own (buttons, tooltips, menus, dialogs, sliders, colour picker, toolbar, single tools), live |
| [Code blocks](code-blocks.md) | The editor-pane code block: languages and highlighting, line numbers, wrap, file names, Copy, editing keys, the HTML it writes, `mountCode` |
| [Cards](cards.md) | Callout, button, feature, testimonial, signature and banner cards; the dialog; your own kinds; the HTML they write |
| [Video](video.md) | Thumbnails (frame, upload, library, link), the slim player, keyboard, `--se-player-*` variables, your own player, servers and `toHTML` |
| [Dialogs and modals](configuration.md#where-menus-and-dialogs-go) | Using the editor inside a host's modal (Radix, Headless UI, MUI, `<dialog>`): the `portal` option |
| [The right-click menu](context-menu.md) | Default rows per target, turning it off, choosing rows by id, your own rows and submenus, opening it from code |
| [Storage and media](storage.md) | The four operations, REST endpoints, response shapes, upload limits, examples for Next.js routes and S3 |
| [API reference](api.md) | The instance, events, hooks, components, the viewer, HTML functions, keyboard shortcuts |
| [Markdown](markdown.md) | Editing `.md` content: reading and writing Markdown, what it can't hold, checking a file is safe to edit |
| [The document model](document-model.md) | Blocks, spans and marks; validating on a server; HTML in and out |

The demo app (`pnpm dev`) shows each of these live: a word processor, a basic comment box, a minimal field,
theming (including density), live controlled options with a custom right-click menu, the viewer with HTML
output, and a host-built toolbar.
