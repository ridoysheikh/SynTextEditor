# Cards

A card is a block made of a few named fields instead of a run of text: a callout, a button, a feature with a
picture, a testimonial, a signature, a banner. It is data —

```json
{ "type": "card", "card": "callout", "data": { "tone": "warning", "title": "Mind the gap", "body": "Closed on Monday." } }
```

— and a card *kind* says which fields it has, how each is checked and how the card is written as HTML. The editor
fills the fields in through a dialog, so a card is never half-edited in the page.

## In the editor

- The toolbar's **Insert card** button (tool id `card`, in the `full` preset) lists the kinds; the right-click menu
  has **Insert → Card**. Any layout can name it: `toolbar: [["card"]]`.
- Pick a card to see its bar: **Edit card**, move up or down, remove. Double-click, or **Edit card…** in the
  right-click menu, opens the dialog too.
- The dialog is made from the kind's field list and shows the card as it will look, live. A picture field takes an
  upload (through your `storage`, or inline when there is none), a pick from the library, or an address.
- The `card` format switches it on: `formats: [..., "card"]`. Without it nothing can be made, pasted or loaded.

## Built-in kinds

| id | fields |
|---|---|
| `callout` | `tone` (info, success, warning, danger, note), `icon` (an emoji), `title`, `body` |
| `button` | `label`, `url`, `tone` (blue, dark, green, red), `style` (solid, outline), `align` |
| `feature` | `image`, `title`, `body`, `label`, `url`, `side` (left, right, top) |
| `testimonial` | `quote`, `name`, `role`, `image` |
| `signature` | `image`, `name`, `role`, `company`, `contact`, `url` |
| `banner` | `tone` (dark, blue, green, light), `title`, `body`, `label`, `url`, `align` |

## From code

```ts
editor.insertCard("callout", { tone: "success", title: "Done", body: "Saved." });  // false when refused
editor.updateCard(index, { body: "Changed" });          // the rest keep their values
editor.openCard("button");                              // the dialog for a new card
editor.openCard(index);                                 // the dialog for the card at a block
editor.cardKinds();                                     // what this editor offers
```

## Your own kinds

A kind is plain data and pure functions, so it also runs on a server. Pass the same list everywhere the document is
read or written:

```tsx
import { esc, h, type CardKind } from "@syntext/react/view";

const rating: CardKind = {
  id: "rating",                                   // a-z, 0-9, "-"; the id of a built-in replaces it
  label: "Rating",
  icon: "⭐",                                      // an emoji, or one of the built-in icon names
  fields: [
    { key: "stars", label: "Stars", type: "select", options: [1, 2, 3, 4, 5].map((n) => ({ value: String(n), label: String(n) })) },
    { key: "text", label: "Comment", type: "textarea", required: true },
  ],
  defaults: { stars: "5" },
  html: (d, { inline }) => h(inline, "div", "my-rating", "color:#d97706", `${"★".repeat(Number(d.stars))} ${esc(d.text)}`),
};

useSynTextEditor({ cards: [rating] });
<SynTextView value={doc} cards={[rating]} />
toHTML(doc, { mode: "inline", cards: [rating] });
parseHtml(html, schemaOf(null, [rating]));
```

Field types: `text`, `textarea`, `url` (http(s), `mailto:`, `tel:`, paths), `image` (an address safe for `src`),
`select` (`options`), `color` (a hex or palette name) and `switch`. A field may be `required`, have a `max`, a
`placeholder`, a `hint`, and appear only `when` another field has a given value. Every value is checked against its
field on the way in (typing, paste, stored data), so a kind only ever receives what it declared.

`html(data, { inline })` writes the card. **Escape every value** — `esc` and `lines` (escaped, with `<br>`) are
exported. With `inline: true` write what email needs: tables and inline styles, nothing that wants a stylesheet.
With `inline: false` write classes; the library's stylesheet draws the built-in ones, and your CSS draws yours.
`h(inline, tag, cls, css, inner, attrs)` writes an element with a class in one mode and a style in the other.
`plain(data)` (optional) is the card as text, for counters, search and text-only email.

## The HTML a card writes

The outer element carries the kind and the values — `<div data-card="callout" data-cdata='{"title":"…"}'>` — in
both modes, so the same HTML reads back into the same card (`parseHtml`), whatever a mail client or a sanitiser did
to the markup inside. A sanitiser that keeps `data-*` attributes keeps the cards editable; one that strips them
leaves the markup as plain, well-formed HTML.

Markdown has no cards (`MARKDOWN_FORMATS` leaves the format out); a stray one is written as its text.
