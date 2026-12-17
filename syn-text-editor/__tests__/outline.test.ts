import { describe, expect, it } from "vitest";
import * as ops from "../core/ops";
import type { RichDoc } from "../core/model";

const doc = (...blocks: RichDoc["blocks"]): RichDoc => ({ version: 1, blocks });
const p = (text: string, extra: object = {}) => ({ type: "p" as const, spans: text ? [{ text }] : [], ...extra });

describe("outline", () => {
  const d = doc(
    { type: "h1", spans: [{ text: "Welcome" }] },
    p("Dear investor,"),
    p("First point", { list: "bullet" }),
    p("Second point", { list: "bullet", indent: 1 }),
    { type: "image", src: "https://x.test/a.png", caption: "Logo", spans: [] },
    p(""),
  );
  it("gives every block a row with its index, kind, text and length", () => {
    const rows = ops.outline(d);
    expect(rows.map((r) => r.b)).toEqual([0, 1, 2, 3, 4, 5]);
    expect(rows[0]).toEqual({ b: 0, type: "h1", text: "Welcome", length: 7 });
    expect(rows[5]).toEqual({ b: 5, type: "p", text: "", length: 0 });
  });
  it("says which rows are list items and how deep", () => {
    const rows = ops.outline(d);
    expect(rows[2]).toMatchObject({ list: "bullet", indent: 0 });
    expect(rows[3]).toMatchObject({ list: "bullet", indent: 1 });
    expect(rows[1].list).toBeUndefined();
  });
  it("lists a picture as a row the caret cannot enter", () => {
    expect(ops.outline(d)[4]).toEqual({ b: 4, type: "image", text: "Logo", length: 0, atom: true });
  });
  it("finds a phrase by block and offsets, in reading order, in any case", () => {
    const hits = ops.findAll(d, "POINT").map(([a, z]) => ({ b: a.b, from: a.o, to: z.o }));
    expect(hits).toEqual([{ b: 2, from: 6, to: 11 }, { b: 3, from: 7, to: 12 }]);
  });
});
