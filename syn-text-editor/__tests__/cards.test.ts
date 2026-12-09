// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import { cardHtml, cardPlain, cardProblem, cleanCardData, cardKind, h, esc, newCardData, BUILTIN_CARDS, type CardKind } from "../core/cards";
import { parseHtml, toHTML } from "../core/html";
import { docToPlain, schemaOf, toDoc, type RichDoc } from "../core/model";

const doc = (...blocks: RichDoc["blocks"]): RichDoc => ({ version: 1, blocks });
const card = (kind: string, data: Record<string, string>) => ({ type: "card" as const, card: kind, data, spans: [] });

describe("cards in the model", () => {
  it("keeps the values a kind declares and drops the rest", () => {
    const d = toDoc(doc(card("callout", { tone: "warning", title: "Careful", body: "Mind the gap", evil: "x" })))!;
    expect(d.blocks[0]).toEqual({ type: "card", card: "callout", data: { tone: "warning", title: "Careful", body: "Mind the gap" }, spans: [] });
  });
  it("drops a card of an unknown kind or with nothing in it", () => {
    expect(toDoc(doc(card("nope", { a: "b" })))!.blocks.some((b) => b.type === "card")).toBe(false);
    expect(toDoc(doc(card("callout", {})))!.blocks.some((b) => b.type === "card")).toBe(false);
  });
  it("checks each value by its field's type", () => {
    const d = toDoc(doc(card("button", { label: "Go", url: "javascript:alert(1)", tone: "purple" })))!;
    expect(d.blocks.find((b) => b.type === "card")?.data).toEqual({ label: "Go" });
    const f = toDoc(doc(card("feature", { title: "T", image: "javascript:x", url: "https://example.com/a" })))!;
    expect(f.blocks[0].data).toEqual({ title: "T", url: "https://example.com/a" });
  });
  it("is left out where the schema doesn't allow cards", () => {
    const d = toDoc(doc(card("callout", { body: "x" })), schemaOf(["bold"]))!;
    expect(d.blocks.some((b) => b.type === "card")).toBe(false);
  });
  it("starts a new card from the kind's defaults, and says what is missing", () => {
    const k = cardKind("button")!;
    expect(newCardData(k).tone).toBe("blue");
    expect(cardProblem(k, newCardData(k))).toMatch(/Opens is needed|needed/);
    expect(cardProblem(k, { label: "Go", url: "https://example.com" })).toBeNull();
  });
  it("reads as plain text", () => {
    expect(docToPlain(doc(card("callout", { title: "Hi", body: "There" })))).toBe("Hi\nThere");
    expect(cardPlain(cardKind("button")!, { label: "Go", url: "https://x.co" })).toBe("Go: https://x.co");
  });
});

describe("cards as HTML", () => {
  const all = BUILTIN_CARDS.map((k) => card(k.id, { ...Object.fromEntries(k.fields.filter((f) => f.type === "text" || f.type === "textarea").map((f) => [f.key, `Some <b>${f.key}</b> & more`])), ...(k.id === "button" ? { url: "https://example.com" } : {}) }));
  it.each(BUILTIN_CARDS.map((k) => k.id))("%s escapes what it is given", (id) => {
    const b = all.find((c) => c.card === id)!;
    for (const inline of [false, true]) {
      const out = toHTML(doc(b), { mode: inline ? "inline" : "class", wrap: false });
      expect(out).not.toMatch(/<b>/);
      expect(out).toContain("&lt;b&gt;");
    }
  });
  it("writes email-safe markup in inline mode: tables and styles, no classes", () => {
    const out = toHTML(doc(card("callout", { tone: "info", title: "Hi", body: "There" })), { mode: "inline" });
    expect(out).toContain("<table");
    expect(out).toContain("style=");
    expect(out).not.toContain("class=");
    expect(out).not.toContain("<script");
  });
  it("reads back to the same card from either mode", () => {
    for (const k of BUILTIN_CARDS) {
      const data = cleanCardData(k, { ...(k.defaults ?? {}), ...Object.fromEntries(k.fields.filter((f) => f.type === "text").map((f) => [f.key, "Word"])), url: "https://example.com", label: "Go" });
      const b = card(k.id, data);
      for (const mode of ["class", "inline"] as const) {
        const back = parseHtml(toHTML(doc(b), { mode }));
        expect(back.find((x) => x.type === "card")?.data, `${k.id} ${mode}`).toEqual(cleanCardData(k, data));
      }
    }
  });
  it("can't be made to carry markup through its data attribute", () => {
    const html = cardHtml({ card: "callout", data: { body: '"><img src=x onerror=alert(1)>' } }, false);
    expect(html).not.toContain("<img");
    const back = parseHtml(html);
    expect(back[0].data?.body).toBe('"><img src=x onerror=alert(1)>');         // text, kept as text
  });
});

describe("your own kinds", () => {
  const rating: CardKind = {
    id: "rating", label: "Rating",
    fields: [{ key: "stars", label: "Stars", type: "select", options: [1, 2, 3, 4, 5].map((n) => ({ value: String(n), label: String(n) })) }, { key: "text", label: "Text", type: "text" }],
    defaults: { stars: "5" },
    html: (d, { inline }) => h(inline, "div", "my-rating", "color:#d97706", `${"★".repeat(Number(d.stars) || 0)} ${esc(d.text)}`),
  };
  it("is allowed through the schema's list, and written by its own function", () => {
    const schema = schemaOf(null, [rating]);
    const d = toDoc(doc(card("rating", { stars: "4", text: "Great <i>" })), schema)!;
    expect(d.blocks[0].data).toEqual({ stars: "4", text: "Great <i>" });
    const out = toHTML(d, { mode: "inline", cards: [rating] });
    expect(out).toContain("★★★★ Great &lt;i&gt;");
    expect(parseHtml(out, schema)[0].card).toBe("rating");
  });
  it("is dropped by a reader that doesn't know it", () => {
    expect(toDoc(doc(card("rating", { stars: "4" })))!.blocks.some((b) => b.type === "card")).toBe(false);
  });
  it("replaces a built-in with the same id", () => {
    const own: CardKind = { ...rating, id: "callout", html: () => "<p>mine</p>" };
    expect(toHTML(doc(card("callout", { x: "1" })), { mode: "inline", cards: [own] })).toContain("<p>mine</p>");
  });
});
