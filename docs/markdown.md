# Markdown

`@syntext/react/markdown` reads GitHub-flavoured Markdown into the editor's document and writes it back. It has no
hooks and no DOM, so it also runs on a server. The Markdown parser it uses is only loaded by hosts that import it.

```ts
import { parseMarkdown, toMarkdown, markdownKeeps, MARKDOWN_FORMATS } from "@syntext/react/markdown";
```

| Export | Does |
|---|---|
| `parseMarkdown(source, options?)` | Markdown → blocks |
| `toMarkdown(doc, options?)` | A document → Markdown (`""` when empty) |
| `markdownKeeps(source, options?)` | `true` when reading and writing the source back renders the same page |
| `MARKDOWN_FORMATS` | The formats Markdown can hold — give them to the editor |

The one option is `breaks`: a single newline is a line break, as in chat messages. Use the same value to read, to
write and to render.

## A Markdown editor

```tsx
const editor = useSynTextEditor({
  formats: MARKDOWN_FORMATS,
  onChange: () => onChange(toMarkdown(editor.getDoc())),
});

useEffect(() => {
  editor.setValue(toDoc({ version: 1, blocks: parseMarkdown(value) }, schemaOf(MARKDOWN_FORMATS)));
}, [value]); // skip the values the editor itself just produced
```

`setValue` does not call `onChange`, so opening a file does not change it.

## Files someone else wrote

The editor's document is smaller than Markdown. Writing a file back can change it when it holds:

- raw HTML (read as text)
- headings below level 4
- a list, code block or table inside a quote, or a code block inside a list item
- a link title, or a numbered list that does not start at 1
- code in a language the editor has no highlighter for

Ask first, and offer the plain source when the answer is no:

```ts
const visual = markdownKeeps(source);
```

Other spellings of the same thing (`__bold__`, `* item`, reference links, hand-wrapped lines) pass the check, and are
written back in one style.

## What is not written

Underline, colour, highlight, font size and paragraph alignment have no Markdown. With `MARKDOWN_FORMATS` the editor
can't produce them.

## Addresses

Only `http`, `https`, `mailto`, `tel` and relative addresses are kept. A bare relative address such as
`refunds.md` is a file next to this one: it is held as `./refunds.md` and written back as `refunds.md`.
