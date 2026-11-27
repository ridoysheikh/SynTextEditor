import { describe, expect, it } from "vitest";
import { toHTML } from "../core/html";
import { toDoc, type Cell, type RichDoc } from "../core/model";
import { listMarkers } from "../core/styles";
import * as tables from "../core/table";

const cell = (text: string, colSpan?: number): Cell => ({ spans: text ? [{ text }] : [], ...(colSpan ? { colSpan } : {}) });
const doc = (rows: Cell[][]): RichDoc => ({ version: 1, blocks: [{ type: "table", spans: [], rows }] });
const texts = (d: RichDoc) => d.blocks[0].rows!.map((r) => r.map((c) => `${c.spans.map((s) => s.text).join("")}:${c.colSpan ?? 1}`));

describe("merged cells", () => {
  const merged = doc([[cell("a"), cell("b"), cell("c")], [cell("d"), cell("wide", 2)]]);

  it("keeps a merged cell and evens up rows by columns, not by cells", () => {
    expect(texts(toDoc(merged)!)).toEqual([["a:1", "b:1", "c:1"], ["d:1", "wide:2"]]);
    expect(texts(toDoc(doc([[cell("a"), cell("b")], [cell("x", 2)], [cell("y")]]))!)).toEqual([["a:1", "b:1"], ["x:2"], ["y:1", ":1"]]);
  });

  it("merges a cell with the next one and splits it again", () => {
    const joined = tables.mergeRight(doc([[cell("a"), cell("b"), cell("")]]), { b: 0, r: 0, c: 0 });
    expect(texts(joined)).toEqual([["a b:2", ":1"]]);
    expect(texts(tables.mergeRight(joined, { b: 0, r: 0, c: 0 }))).toEqual([["a b:3"]]);
    expect(texts(tables.splitCell(joined, { b: 0, r: 0, c: 0 }))).toEqual([["a b:1", ":1", ":1"]]);
    expect(tables.mergeRight(joined, { b: 0, r: 0, c: 1 })).toBe(joined);
  });

  it("adds and removes columns through a merged cell", () => {
    expect(texts(tables.insertCol(merged, 0, 1, 1, 0))).toEqual([["a:1", "b:1", ":1", "c:1"], ["d:1", "wide:3"]]);
    expect(texts(tables.insertCol(merged, 0, 0, 1, 0))).toEqual([["a:1", ":1", "b:1", "c:1"], ["d:1", ":1", "wide:2"]]);
    expect(texts(tables.deleteCol(merged, 0, 1, 0) as RichDoc)).toEqual([["a:1", "c:1"], ["d:1", "wide:1"]]);
    expect(tables.insertRow(merged, 0, 1, 1).blocks[0].rows![2]).toHaveLength(3);
  });

  it("steps through cells and finds the one under a column", () => {
    expect(tables.stepCell(merged, { b: 0, r: 0, c: 2 }, 1)).toEqual({ b: 0, r: 1, c: 0 });
    expect(tables.stepCell(merged, { b: 0, r: 1, c: 1 }, 1)).toBeNull();
    expect(tables.cellBelow(merged, { b: 0, r: 0, c: 2 }, 1)).toEqual({ b: 0, r: 1, c: 1 });
    expect(tables.cellBelow(merged, { b: 0, r: 1, c: 1 }, -1)).toEqual({ b: 0, r: 0, c: 1 });
  });

  it("writes colspan to HTML", () => {
    expect(toHTML(merged)).toContain('<td colspan="2">wide</td>');
    expect(toHTML(merged, { mode: "inline" })).toContain('colspan="2"');
  });
});

describe("list numerals", () => {
  const items = ["x", "y"].map((text) => ({ type: "p" as const, list: "ordered" as const, spans: [{ text }] }));
  const nested = [...items, { type: "p" as const, list: "ordered" as const, indent: 1, spans: [{ text: "z" }] }];

  it("writes numbers in the digits and with the ending asked for", () => {
    expect(listMarkers(nested)).toEqual(["1.", "2.", "a."]);
    expect(listMarkers(nested, { digits: "০১২৩৪৫৬৭৮৯", suffix: "।" })).toEqual(["১।", "২।", "a।"]);
    expect(listMarkers(items, { digits: "abc" })).toEqual(["1.", "2."]);
  });

  it("keeps the HTML list value a plain number", () => {
    const html = toHTML({ blocks: items }, { numbering: { digits: "০১২৩৪৫৬৭৮৯", suffix: "।" } });
    expect(html).toContain('data-marker="২।"');
    expect(html).toContain('value="2"');
  });
});
