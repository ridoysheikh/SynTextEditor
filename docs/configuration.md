# Configuration

Everything `useSynTextEditor(config)`, `<SynEditor {...config} />` and `new SynTextEditor(config)` accept.

## Controlled options

Options are props: change one and the same editor follows — the document, the caret and undo history are kept.

| Live | How |
|---|---|
| `value` | a value different from the one the editor last reported replaces the content |
| `readOnly` | |
| `onChange` `onFocus` `onBlur` `onError` | the latest functions are always used |
| `preset` `formats` `toolbar` `statusbar` `stickyToolbar` `toolbarWrap` `placeholder` `maxLength` `minHeight` `maxHeight` `variant` `spellCheck` `ariaLabel` `theme` `density` `vars` `classNames` `styles` `colors` `highlights` `fonts` `sizes` `numbering` `page` | compared by value, so inline objects and arrays are fine |
| `storage` `upload` `contextMenu` `components` | read when used, so functions inside them are always the latest |

Only `history`, `autoFocus` and `id` are read once. Outside React, or from anywhere with the instance:

```ts
editor.setOptions({ theme: "dark", density: "comfortable", toolbar: false });
```

Changing `preset` or `formats` changes what can be typed, pasted and inserted from then on; content already in the
document stays as it is (validate on save with [`toDoc`](document-model.md#validating-on-a-server)).

```tsx
function Note({ dark, compact, locked }: Props) {
  const editor = useSynTextEditor({
    theme: dark ? "dark" : "light",
    density: compact ? "compact" : "comfortable",
    readOnly: locked,
    preset: locked ? "minimal" : "full",
    vars: { accent: brandColor },
  });
  return editor.render();
}
```

## Content

| Option | Type | Default | |
|---|---|---|---|
| `value` | `RichDoc \| string \| null` | empty | The document, its JSON string, or plain text. Live: see [controlled](getting-started.md#controlled-or-uncontrolled). |
| `preset` | `"full" \| "standard" \| "basic" \| "minimal"` | `"full"` | What the editor allows and its toolbar. See [presets](customization.md#presets-and-formats). |
| `formats` | `Format[]` | the preset's | What the document may hold. Overrides the preset. Paste and shortcuts keep to it. `"card"` allows [cards](cards.md). |
| `cards` | `CardKind[]` | — | Your own [card kinds](cards.md#your-own-kinds), beside the built-in ones. Pass the same list to `<SynTextView cards>` and `toHTML`. |
| `placeholder` | `string` | — | Shown while the editor is empty. |
| `maxLength` | `number` | — | Characters of text. The status bar counts toward it and turns red past it. Not enforced while typing — validate on submit. |
| `history` | `number` | `300` | Undo steps kept. |

## Behaviour

| Option | Type | Default | |
|---|---|---|---|
| `readOnly` | `boolean` | `false` | No editing; the toolbar is disabled, links open on click. Live. |
| `autoFocus` | `boolean` | `false` | Focus when mounted. |
| `embedUrls` | `boolean` | `false` | A pasted address of an image or video (`.png`, `.jpg`, `.webp`, `.mp4`, `.webm`…), alone on an empty line, becomes the picture or video instead of text. Ctrl+Shift+V pastes plain text. Live. |
| `spellCheck` | `boolean` | `true` | The browser's spell check. |
| `id` | `string` | — | On the editable element, for `<label htmlFor>`. |
| `ariaLabel` | `string` | `"Rich text editor"` | Accessible name. |
| `code` | `{ highlight?, languages? }` | colours on, every language | [Code blocks](code-blocks.md): `highlight: false` draws them uncoloured; `languages` lists the ids the language menu offers. Live. |
| `portal` | `"auto" \| "body" \| HTMLElement \| () => HTMLElement` | `"auto"` | Where menus, pickers and dialogs are drawn — see below. Live. |

### Where menus and dialogs go

The editor's menus, colour picker, tooltips, right-click menu and dialogs float above the page. With `portal: "auto"`
(the default) they're drawn **inside the nearest dialog around the editor**: a `<dialog>`, an element with
`role="dialog"` / `role="alertdialog"` / `aria-modal="true"`, or one you mark with `data-se-portal`. Otherwise they go
into `<body>`.

This matters when the editor sits in a host's modal: a Radix / shadcn `Dialog` or `Sheet`, Headless UI, MUI, React
Aria or a native modal `<dialog>`. Those make everything outside themselves inert. They switch pointer events off
on `<body>`, keep focus inside, and block scrolling. A picker drawn in `<body>` would show but ignore clicks (the
pointer falls through to the text behind it), and its fields couldn't keep focus. Drawn inside the dialog, it works
as usual:

- Positions account for a dialog that is transformed (centred with `translate`) or clips (`overflow: hidden`): menus
  stay inside its box and scroll when there's no room, and a dialog's backdrop still covers the screen.
- Escape closes the editor's open menu or dialog first (then the find bar, then full screen) and goes no further, so
  the host's dialog stays open. With nothing of the editor's open, Escape reaches the host as usual.
- In `<body>`, layers still turn pointer events back on for themselves (`.se-layer { pointer-events: auto }`).

`"body"` always uses `<body>`. Pass an element, or a function returning one, to choose the container yourself.

## Toolbar and frame

| Option | Type | Default | |
|---|---|---|---|
| `toolbar` | `ToolId[][] \| false` | the preset's | Groups of tools, a divider between groups. `false` hides it. See [tool ids](customization.md#toolbar-layout). Ids of [your own tools](components.md#tools) go here too. |
| `statusbar` | `boolean` | on for `full` | Word and character counts, upload progress, table position. |
| `stickyToolbar` | `boolean` | `false` | The toolbar stays at the top while the page scrolls. |
| `toolbarWrap` | `"wrap" \| "scroll"` | `"wrap"` | When narrow: wrap onto more rows, or scroll sideways. |
| `variant` | `"default" \| "borderless" \| "document"` | `"default"` | A bordered box; no border or background (sits in your own card); or a page on a desk for long-form writing. |
| `minHeight` | `number \| string` | `"8rem"` | Writing area height. Numbers are px. |
| `maxHeight` | `number \| string` | — | Past this the writing area scrolls (the toolbar stays). |

## Look

| Option | Type | Default | |
|---|---|---|---|
| `theme` | `"light" \| "dark" \| "auto" \| "inherit"` | `"inherit"` | `inherit` follows a `.dark` ancestor; `auto` follows the system. See [Theming](theming.md#theme-modes). |
| `density` | `"compact" \| "comfortable"` | `"compact"` | Spacing of the toolbar, dialogs and document. |
| `vars` | `ThemeVars` | — | Variables set inline: `{ accent: "#e11d48" }` → `--se-accent`. Keys may also be full names (`"--se-c-red"`). |
| `classNames` | `{ root?, toolbar?, surface?, content?, statusbar?, layer? }` | — | Extra classes per part — Tailwind classes work. `layer` is the wrapper of menus and dialogs (for theme classes). |
| `styles` | same keys, `CSSProperties` | — | Inline styles per part. |
| `colors` | `Swatch[]` | 9 colours | The text-colour palette. See [palettes](customization.md#palettes-fonts-and-sizes). |
| `highlights` | `Swatch[]` | 9 colours | The highlight palette. |
| `fonts` | `FontOption[] \| { add: FontOption[] }` | 7 faces | The font menu. A list replaces the defaults; `{ add }` pushes yours after them. A font with `src` is loaded for you. See [custom fonts](customization.md#custom-fonts). |
| `sizes` | `number[]` | 10–64 | The size menu (any size 8–96 can still be typed). |
| `numbering` | `{ digits?, suffix? }` | — | Ordered lists in other digits (ten characters for 0–9) and endings: `{ digits: "০১২৩৪৫৬৭৮৯", suffix: "।" }`. |

## Page

`page` draws the document as a sheet of paper on a desk. `render()` takes `pageHeader` and `pageFooter`, drawn on the
same sheet around the text; they are your elements and never part of the document.

```tsx
const editor = useSynTextEditor({ page: { width: 595, minHeight: 842, padding: "0 69px", zoom: 1.33 } });
return editor.render({ pageHeader: <Letterhead />, pageFooter: <Signatures /> });
```

| option | type | what it does |
|---|---|---|
| `page.width` | number (px) or CSS length | The sheet's width before zoom (default `--se-page-width`). |
| `page.minHeight` | number or CSS length | Its least height, e.g. one sheet of paper. |
| `page.padding` | number or CSS length | The margins around the text. The header and footer run the full width. |
| `page.zoom` | number | Scales the sheet; the toolbar and menus stay as they are. |

## Media

| Option | Type | Default | |
|---|---|---|---|
| `storage` | `StorageAdapter \| RestStorageOptions` | — | Where uploads go and the library comes from. See [Storage](storage.md). |
| `upload.accept` | `string` | images, video, PDF, Office, CSV, TXT, ZIP | Like `<input accept>`; also filters pasted and dropped files. |
| `upload.maxSize` | `number` (bytes) | 25 MB | Largest file. |
| `upload.inlineLimit` | `number` (bytes) | 1 MB | Without storage, images and video up to this size are embedded as data URLs. `0` turns it off. |

## Callbacks

| Option | Signature | |
|---|---|---|
| `onChange` | `(value: RichDoc \| null, editor) => void` | Every change. `null` when empty. |
| `onFocus` | `(editor) => void` | Focus entered the editor (cells included). |
| `onBlur` | `(editor) => void` | Focus left the editor. |
| `onError` | `(error: Error, editor) => void` | Rejected files, failed uploads, storage errors, a blocked clipboard read. |

## Dialogs

| Option | Type | Default | |
|---|---|---|---|
| `dialogs` | `"dialog" \| "sheet" \| { default?, gallery?, link?, media?, preview? }` | `"dialog"` | How dialogs open: centred, or as a **sheet** — a panel from the right edge (offset by `--se-sheet-top`, sized by `--se-sheet-width`). The object form chooses per dialog: `{ gallery: "sheet" }` keeps the small ones centred. Live. |

## Components

| Option | Type | Default | |
|---|---|---|---|
| `components` | `ComponentsConfig` | the library's | Your own components for any part of the UI — each gets the part's props plus `Default`. `tools` replaces or adds toolbar tools by id. Live. See [Your own components](components.md). |

## Right-click menu

| Option | Type | Default | |
|---|---|---|---|
| `contextMenu` | `boolean \| { items?, nativeWithShift? }` | `true` | `false` keeps the browser's menu. `items`: a list of row ids, or `(ctx, defaults) => rows`. `nativeWithShift` (default `true`): Shift + right-click opens the browser's menu. See [The right-click menu](context-menu.md). |

## Examples

```ts
// A comment box: text weight and lists, 500 characters, counter shown
useSynTextEditor({ preset: "basic", maxLength: 500, statusbar: true, minHeight: 96, placeholder: "Reply…" });

// A CMS body field
useSynTextEditor({ preset: "standard", storage, stickyToolbar: true, maxHeight: "70vh" });

// A document editor
useSynTextEditor({ preset: "full", variant: "document", density: "comfortable", storage, autoFocus: true });

// Exactly these formats, with a matching toolbar
useSynTextEditor({
  formats: ["bold", "italic", "h2", "h3", "bullet", "link", "image"],
  toolbar: [["block"], ["bold", "italic"], ["bullet"], ["link", "image"]],
});
```
