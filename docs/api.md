# API reference

- [Entries](#entries)
- [The instance](#the-instance) — reading, writing, commands, dialogs, uploads, events
- [Hooks and components](#hooks-and-components)
- [EditorState](#editorstate)
- [The viewer and HTML](#the-viewer-and-html)
- [Keyboard](#keyboard)

## Entries

| Import | For | Notes |
|---|---|---|
| `@syntext/react` | the editor, hooks, tools, storage helpers — and everything in `/view` | `"use client"` |
| `@syntext/react/view` | `SynTextView`, `toHTML`, `parseHtml`, the model and validation | server-safe: no hooks, no DOM needed (except `parseHtml`) |
| `@syntext/react/layout`, `/theme`, `/tailwind` | stylesheets | see [Getting started](getting-started.md#the-stylesheets) |

## The instance

`useSynTextEditor(config)` returns a `SynTextEditor`. Outside React: `createSynTextEditor(config)`, then
`editor.attach(element)` (returns a teardown function).

### Reading

| Method | Returns |
|---|---|
| `getValue()` | `RichDoc \| null` — null when empty |
| `getDoc()` | `RichDoc` — even when empty |
| `getJSON()` | `string` |
| `getHTML(opts?)` | `string` — `{ mode: "class" \| "inline", wrap?: boolean }`, see [HTML](#the-viewer-and-html) |
| `getText()` | plain text, list markers included |
| `getLength()` / `getWords()` | characters (no line breaks) / words |
| `isEmpty()` | `boolean` |
| `getState()` | [`EditorState`](#editorstate) `\| null` (null until mounted) |
| `getSelection()` | `{ anchor, focus }` positions `{ b: blockIndex, o: offset }` |
| `getOutline()` | `OutlineRow[]` — one row per block: `{ b, type, text, length, list?, indent?, checked?, atom? }`; `b` is the index the other calls take |
| `find(phrase, caseSensitive?)` | `{ b, from, to }[]` — where the phrase is, in reading order |
| `getCaretContext()` | `CaretContext \| null` — the caret's block text, offset and box, for [inline completion](#inline-completion-and-marks) |
| `isReady()` | the editor is on screen |
| `isReadOnly()` | `boolean` |

### Writing

| Method | |
|---|---|
| `setValue(value)` | replace the content (document, JSON, plain text or null). Clears undo history. |
| `clear()` | `setValue(null)` |
| `focus()` / `blur()` | |
| `setReadOnly(b)` | |

### Commands

Each acts on the selection, or — with a bare caret — on what's typed next.

| Method | |
|---|---|
| `undo()` `redo()` | |
| `toggleBold()` `toggleItalic()` `toggleUnderline()` `toggleStrike()` `toggleCode()` / `toggle(mark)` | |
| `setScript("sub" \| "sup")` | toggles |
| `setColor(c)` `setHighlight(c)` | palette name or hex; `null` clears |
| `setFont(stack)` | CSS font-family; `null` clears |
| `setSize(px)` | 8–96; `null` back to the block's size |
| `setBlock(type)` | `"p" \| "h1" \| "h2" \| "h3" \| "h4" \| "quote" \| "code"` |
| `setCode({ lang?, title?, lineNumbers?, lineWrap? }, b?)` | change the caret's code block (or block `b`) — [code blocks](code-blocks.md) |
| `copyCode(b?)` | a code block's text to the clipboard; resolves `true` / `false` |
| `setAlign(a)` | `"left" \| "center" \| "right" \| "justify"` (aligns a selected image too) |
| `toggleList(kind)` | `"bullet" \| "ordered" \| "check"` |
| `indent(delta = 1)` | list nesting, `-1` to step out |
| `setLink(href, text?)` | `undefined` removes; with a bare caret, inserts `text` (or the address) as a link |
| `clearFormatting()` | |
| `insertText(text)` | at the caret, replacing the selection |
| `setSelection(b, from, to = from)` | put the caret (or select `[from, to)`) in block `b` and focus the writing area; typing and Enter then act there |
| `replaceRange(from, to, text, block?)` | replace characters `[from, to)` of a block (default: the caret's), keep their formatting, caret after |
| `markPhrases(phrases)` / `clearMarks()` | highlight phrases without touching the document — see [marks](#inline-completion-and-marks) |
| `insertHTML(html)` | read into the model and the editor's formats, like a paste |
| `insertRule()` | |
| `insertTable(rows = 3, cols = 3, header = true)` | the caret goes into the first cell |
| `insertImage(src, { alt?, caption?, width? })` | `width` in percent |
| `insertVideo(src, { caption?, width?, poster? })` | `poster`: the [thumbnail](video.md#thumbnails) |
| `setVideoThumbnail(index, src \| null)` | set or remove a video's thumbnail |
| `captureThumbnail(index)` | the frame the video shows now → upload → thumbnail; resolves `true` when it worked |
| `uploadThumbnail(file)` | store an image through storage (or inline); resolves its address, or `null` |
| `openThumbnailLibrary(index)` | the library, to pick an image as the thumbnail |
| `insertFile(src, { name?, bytes?, mime? })` | |
| `insertAsset(asset)` | an `Asset` from your storage |
| `selectAll()` | |

Lower-level operations live on `editor.engine` (null until mounted): `stepSize(delta)`, `copyFormat()` /
`applyFormat()` / `cancelFormat()`, `updateAtom(patch, index?)`, `removeAtom(index?)`, `moveAtom(±1, index?)`,
`selectAtom(index)`, table edits `addRow(0|1)`, `addCol(0|1)`, `deleteRow()`, `deleteCol()`, `toggleHeader()`,
`deleteTable()`, and `find(q)`, `findNext(q, caseSensitive?, back?)`, `replaceNext(q, r)`, `replaceAll(q, r)`.

### Dialogs and modes

| Method | |
|---|---|
| `openGallery(kind?, replaceIndex?)` | the media library; `kind` filters; `replaceIndex` swaps the file of that media block |
| `openLink()` | link dialog for the selection |
| `openMediaDetails(index)` | alt text, caption, width |
| `openCard(kind \| index)` | a card's dialog — a new card of that kind, or the card at that block |
| `insertCard(kind, data?)` · `updateCard(index, data)` · `cardKinds()` | make, change and list [cards](cards.md) |
| `openPreview()` | rendered / HTML / JSON preview |
| `closeModal()` | |
| `toggleFind(open?)` | find & replace bar |
| `toggleFullscreen(on?)` | |
| `getUI()` | `{ modal, find, fullscreen, uploads, contextMenu, rev }` |

### Right-click menu and options

| Method | |
|---|---|
| `openContextMenu(x?, y?, target?)` | open the menu — at the caret, at a point, or as a right-click on `target` would. `false` when nothing opened |
| `closeContextMenu()` | |
| `contextMenuEnabled` | `config.contextMenu !== false` |
| `setOptions(patch, { silent? })` | change [live options](configuration.md#controlled-options) |

See [The right-click menu](context-menu.md) for rows, ids and the context object.

### Uploads

| Member | |
|---|---|
| `uploadFiles(files, near?, insert = true)` | upload through storage (or inline); inserts each as it arrives; resolves to the `Asset[]` |
| `accepts(file)` | `null` if the file may be added, else the reason |
| `storage` | the resolved `StorageAdapter`, or null |
| `uploadConfig` | `{ accept, maxSize, inlineLimit }` with defaults filled in |

### Events

```ts
const off = editor.on("change", (doc) => { … });   // returns an unsubscribe function
editor.once("ready", () => editor.focus());
```

| Event | Payload | When |
|---|---|---|
| `change` | `RichDoc \| null` | the document changed |
| `state` | — | selection, active formats, undo availability… |
| `ui` | — | a dialog, the find bar, fullscreen, uploads or read-only changed |
| `focus` / `blur` | — | focus entered / left the editor |
| `ready` | — | the editor mounted |
| `error` | `Error` | a file was refused, an upload / storage call failed, or the clipboard couldn't be read |
| `contextmenu` | `ContextMenuContext` | the right-click menu opened |

### Inline completion and marks

For `@mention` or `[%{token}` pickers and checkers that point at wording, without a plugin system.

```tsx
const [ctx, setCtx] = useState<CaretContext | null>(null);
useEffect(() => editor.on("state", () => setCtx(editor.getCaretContext())), [editor]);

// the text before the caret decides whether a popup shows
const before = ctx?.text.slice(0, ctx.index) ?? "";
const trigger = /\[%\{([\w.]*)$/.exec(before);

// pick an item: swap the typed trigger for the real thing
if (ctx && trigger) editor.replaceRange(ctx.index - trigger[0].length, ctx.index, "[%{deal.name}]");

// place the popup: inside ctx.container (the editor's positioned scroll box), at ctx.bounds
<div style={{ position: "absolute", top: ctx.bounds.top + ctx.bounds.height, left: ctx.bounds.left }} />
```

| `CaretContext` | |
|---|---|
| `text` | plain text of the caret's block (a paragraph, list item, heading or table cell) |
| `index` | the caret's offset into `text` |
| `block` | the block's index in the document (0 inside a table cell) |
| `bounds` | `{ top, left, height }` relative to `container`'s scroll box, or null |
| `container` | the editor's scroll box (`.se-scroll`, positioned) — put the popup inside it |

`markPhrases(["act now", "guaranteed"])` underlines every occurrence (case-insensitive) with the browser's CSS
Custom Highlight API and returns how many it found. Marks are a *view*: they are not in `getHTML()`, `getValue()` or
undo, and they follow edits. `clearMarks()` removes them. Colour with `--se-mark`. Browsers without the Highlight
API count matches but draw nothing.

### Other members

`addFonts(...fonts)` (push onto the font menu and load them — see [custom fonts](customization.md#custom-fonts)),
`config` (the current options), `schema` (`has(format)`), `toolbar` (the resolved layout),
`palette` (`{ colors, highlights, fonts, sizes }`), `themeClass`, `varStyle`, `render({ className?, style? })`.

## Hooks and components

| | |
|---|---|
| `useSynTextEditor(config)` | create an editor for this component's lifetime; returns a stable instance |
| `useEditorValue(editor, events, select)` | re-render when `select(editor)` changes after any of `events` — e.g. `useEditorValue(editor, ["change"], (e) => e.getWords())` |
| `<SynEditor {...config} className? style? />` | the editor as a component |
| `<EditorView editor />` | what `editor.render()` returns |
| `blockFromAsset(asset)` | the block an asset would insert as |
| `createRestStorage(options)` / `createMemoryStorage(options)` | [storage](storage.md) helpers; `kindOf(mime)` |
| `PRESETS`, `TOOL_FORMAT`, `toolAllowed(editor, id)` | presets and the tool → format map |
| `mountPlayer(el, opts?)` · `mountPlayers(scope?, opts?)` · `captureFrame(video)` · `formatTime(s)` | the [player](video.md#for-html-from-tohtml)'s DOM functions (main entry only) |
| `LIVE_OPTIONS` | the option names `setOptions` and the hook keep live |
| `defaultContextItems(ctx)`, `resolveContextItems(ctx)`, `tidyContextItems(rows)`, `pasteFromClipboard(editor, plain?)`, `CONTEXT_ITEM_IDS` | the [right-click menu](context-menu.md)'s rows |
| `<ContextMenu editor />` | the menu itself (mounted by `render()`) |
| `ComponentsContext`, `overridable(name, C)`, `SLOT_NAMES` | [replaceable parts](components.md); types `SynComponents`, `ComponentsConfig`, `Replacement<P>` and each slot's props |

Tools and primitives: see [Customization](customization.md#your-own-toolbar).

## EditorState

What `editor.getState()` returns, and what tools render from.

| Field | Type | |
|---|---|---|
| `active.marks` | `Marks` | formats every selected character shares (or the caret's) |
| `active.size` | `number \| null` | px, null when mixed |
| `active.block` | `TextType \| null` | null when mixed |
| `active.align` | `Align \| null` | |
| `active.list` | `ListKind \| null \| "mixed"` | |
| `canUndo` / `canRedo` | `boolean` | |
| `painting` | `boolean` | the format painter is waiting for a selection |
| `link` | `string \| null` | the link at the selection |
| `length` / `words` | `number` | |
| `atom` | `number \| null` | index of the selected image, video, file, rule or table |
| `cell` | `{ b, r, c } \| null` | the table cell holding the caret |
| `focused` / `empty` | `boolean` | |

## The viewer and HTML

From `@syntext/react/view` (and the main entry).

### `<SynTextView />`

| Prop | Type | Default | |
|---|---|---|---|
| `value` | `RichDoc \| string \| null` | — | a document, its JSON, or plain text |
| `theme` | `"light" \| "dark" \| "inherit"` | `"inherit"` | |
| `density` | `"compact" \| "comfortable"` | `"compact"` | |
| `className`, `style` | | | on the `.se-content` root |
| `fallback` | `ReactNode` | `null` | shown for an empty document |
| `linkTarget` | `"_blank" \| "_self"` | `"_blank"` | links get `rel="noopener noreferrer nofollow"` |
| `fonts` | `FontOption[] \| { add }` | — | the editor's `fonts`: faces the document uses that have a `src` are loaded |
| `components` | `{ VideoPlayer? }` | — | your own [video player](video.md#making-it-yours); gets `Default` |

### Functions

| Function | |
|---|---|
| `mountCode(root)` · `codeTextOf(pre)` · `copyText(text)` | the Copy button on [code blocks](code-blocks.md#in-html) in HTML from `toHTML` · a drawn block's text · copy with a fallback |
| `CODE_LANGUAGES` · `codeLanguage(name)` · `detectLanguage(text)` · `tokenize(text, lang)` · `codeLines(spans, lang)` · `blockLanguage(b)` · `codeLabel(b)` | [code blocks](code-blocks.md#functions) |
| `toHTML(doc, { mode?, wrap? })` | `"class"` (default): `se-*` classes, wrapped in `<div class="se-content">` unless `wrap: false` — needs the stylesheets. `"inline"`: self-contained inline styles, for email and other apps. Text and attributes are escaped. |
| `parseHtml(html, schema?)` | HTML → blocks, filtered by a schema (browser only — uses `DOMParser`) |
| `toDoc(value, schema?)` | anything stored → a clean `RichDoc` or null |
| `schemaOf(formats)` | a schema from a list of formats |
| `docToPlain(doc)` (alias `toPlainText`) · `docLength(doc)` · `docWords(doc)` · `isEmptyDoc(doc)` | |
| `safeLink(href)` · `safeSrc(src)` | the URL checks the model uses |
| `VideoPlayer` · `safePoster(src)` | the [video player](video.md) (a client component) · the thumbnail address check |
| `colorValue(name, "color" \| "highlight", inline?)` | a palette name → CSS value |
| `resolveFonts(fonts)` · `fontFaceCSS(fonts)` · `fontStylesheets(fonts)` · `usedFonts(fonts, blocks)` · `loadFonts(fonts)` · `fontFamily(value)` | [custom fonts](customization.md#custom-fonts) |
| `COLORS` `HIGHLIGHTS` `FONTS` `SIZES` `BLOCK_SIZE` `BLOCK_LABEL` `ALL_FORMATS` | defaults and constants |

## Keyboard

`Ctrl` is `⌘` on macOS.

| Action | Keys |
|---|---|
| Bold / italic / underline | Ctrl+B / Ctrl+I / Ctrl+U |
| Strikethrough · inline code | Ctrl+Shift+X · Ctrl+E |
| Superscript · subscript | Ctrl+. · Ctrl+, |
| Paragraph · Heading 1–4 | Ctrl+Alt+0 · Ctrl+Alt+1…4 |
| Bulleted · numbered · checklist | Ctrl+Shift+8 · Ctrl+Shift+7 · Ctrl+Shift+9 |
| Align left / centre / right / justify | Ctrl+Shift+L / E / R / J |
| Font size down / up | Ctrl+Shift+, / Ctrl+Shift+. |
| Indent / outdent a list | Tab / Shift+Tab |
| Two spaces in a code block | Tab |
| Line break (same block) | Shift+Enter |
| Leave a code block | Enter on an empty last line |
| Link · find & replace | Ctrl+K · Ctrl+F |
| Undo · redo | Ctrl+Z · Ctrl+Shift+Z or Ctrl+Y |
| Clear formatting | Ctrl+\ |
| Copy / apply formatting | Ctrl+Alt+C / Ctrl+Alt+V (Esc cancels) |
| Paste as plain text | Ctrl+Shift+V |
| Table: next / previous cell | Tab / Shift+Tab (Tab past the last cell adds a row) |
| Table: leave | arrows at the table's edges |
| Selected image / table / rule | Enter or ↓ → line after · ↑ → line before · Delete or Backspace removes |
| Open a link (editor) | Ctrl+click |
| Context menu at the caret | Menu key · Shift+F10 (Shift + right-click: the browser's menu) |
| Leave full screen | Esc |

Markdown starts, typed at the beginning of a plain line followed by a space: `#` `##` `###` `####` headings,
`-` `*` bullets, `1.` `1)` numbers, `[]` `[x]` checklist, `>` quote, ```` ``` ```` code block. Each only works if the
editor allows that format.
