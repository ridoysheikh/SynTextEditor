import { describe, expect, it } from "vitest";
import { markdownKeeps, parseMarkdown, toMarkdown, MARKDOWN_FORMATS } from "../core/markdown";
import { safeLink, schemaOf, toDoc, type RichDoc } from "../core/model";

const doc = (...blocks: RichDoc["blocks"]): RichDoc => ({ version: 1, blocks });
const p = (...spans: RichDoc["blocks"][number]["spans"]) => ({ type: "p" as const, spans });
const round = (md: string, breaks = false) =>
  toMarkdown(toDoc({ version: 1, blocks: parseMarkdown(md, { breaks }) }, schemaOf(MARKDOWN_FORMATS)), { breaks });

describe("markdown round trip", () => {
  const same = [
    "# Title\n\nSome **bold**, *italic*, ~~struck~~ and `code`.\n",
    "## Steps\n\n1. Open it\n2. Press **Save**\n   - then wait\n\n- [x] done\n- [ ] not yet\n",
    "> A quote\\\n> on two lines\n\n---\n",
    "```typescript\nconst a = 1;\n\n  b();\n```\n",
    "````markdown\n```\nfenced\n```\n````\n",
    "A [page](../billing/refunds.md), a [neighbour](refunds.md#fees), [home](/docs) and [mail](mailto:a@b.co).\n",
    "![A chart](https://example.com/a.png \"Last month\")\n",
    "| Plan | Price |\n| --- | ---: |\n| Free | 0 |\n| Pro \\| Team | 9 |\n",
    "See https://example.com/a for more.\n",
    "**[Bold link](https://example.com)** and [part **bold**](https://example.com).\n",
    "***Both*** at once, and **bold with *italic* inside**.\n",
  ];
  it.each(same)("writes back %j", (md) => {
    expect(round(md)).toBe(md);
    expect(markdownKeeps(md)).toBe(true);
  });

  it("keeps the page of other spellings of the same thing", () => {
    for (const md of ["Title\n=====\n", "__bold__ and _italic_", "* a\n\n* b\n", "a line\nwrapped by hand", "```ts\nx\n```", "[a][1]\n\n[1]: https://example.com\n", "<div>shown as text</div> after"]) {
      expect(round(md)).not.toBe("");
    }
    for (const md of ["__bold__ and _italic_", "* a\n\n* b\n", "```ts\nx\n```", "[a][1]\n\n[1]: https://example.com\n"]) expect(markdownKeeps(md)).toBe(true);
  });

  it("says when a visual edit would change the page", () => {
    for (const md of ["##### Five deep", "> - a list in a quote", "[a](https://x.co \"title\")", "3. starts at three", "```mermaid\ngraph\n```", "- item\n\n  ```\n  code in a list\n  ```\n"]) {
      expect(markdownKeeps(md), md).toBe(false);
    }
  });

  it("keeps text that looks like Markdown as text", () => {
    for (const text of ["# not a heading", "1. not a list", "- not a bullet", "> not a quote", "a * b * c", "snake_case_name and _x_", "<b>not bold</b>", "[not](a link)", "&amp; stays", "back\\slash", "---", "~not struck~", "tick ` mark"]) {
      const written = toMarkdown(doc(p({ text })));
      expect(parseMarkdown(written), `${text} → ${written}`).toEqual([p({ text })]);
    }
  });

  it("keeps line breaks, and soft wraps only without `breaks`", () => {
    expect(toMarkdown(doc(p({ text: "a\nb" })))).toBe("a\\\nb\n");
    expect(toMarkdown(doc(p({ text: "a\nb" })), { breaks: true })).toBe("a\nb\n");
    expect(parseMarkdown("a\nb")[0].spans[0].text).toBe("a b");
    expect(parseMarkdown("a\nb", { breaks: true })[0].spans[0].text).toBe("a\nb");
  });

  it("moves spaces and punctuation out of the marks", () => {
    expect(toMarkdown(doc(p({ text: "a " }, { text: "bold ", bold: true }, { text: "word" })))).toBe("a **bold** word\n");
    expect(toMarkdown(doc(p({ text: "end.", bold: true }, { text: "Next" })))).toBe("**end**.Next\n");
  });

  it("drops unsafe addresses and what Markdown has no word for", () => {
    expect(parseMarkdown("[x](javascript:alert(1))")[0].spans).toEqual([{ text: "x" }]);
    expect(toMarkdown(doc(p({ text: "x", underline: true, color: "red" })))).toBe("x\n");
    expect(toMarkdown(doc(p({ text: "" })))).toBe("");
  });

  it("lets the model keep relative addresses", () => {
    expect(safeLink("../billing/refunds.md")).toBe("../billing/refunds.md");
    expect(safeLink("./a.md")).toBe("./a.md");
    expect(safeLink("example.com/x")).toBe("https://example.com/x");
  });
});
