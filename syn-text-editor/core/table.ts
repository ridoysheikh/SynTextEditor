/**
 * Tables as pure functions. A table is one block; its cells hold spans. Editing inside a cell runs the ordinary
 * text ops on a one-block document made from the cell (`cellDoc`) and writes the result back (`withCell`).
 */
import { emptyCell, normaliseSpans, type Block, type Cell, type RichDoc, type Span } from "./model";
import { withBlocks, type Result } from "./ops";

export interface CellRef { b: number; r: number; c: number }
export const MAX_ROWS = 200;
export const MAX_COLS = 20;

export const newTable = (rows: number, cols: number, head = true): Block => ({
  type: "table",
  spans: [],
  ...(head ? { head: true as const } : {}),
  rows: Array.from({ length: Math.min(MAX_ROWS, Math.max(1, rows)) }, () => Array.from({ length: Math.min(MAX_COLS, Math.max(1, cols)) }, emptyCell)),
});

export const cellAt = (d: RichDoc, ref: CellRef): Cell | undefined => d.blocks[ref.b]?.rows?.[ref.r]?.[ref.c];

// A cell's place in `CellRef` is its index in the row; merged cells make that differ from the column it sits in.
export const spanOf = (c: Cell | undefined): number => c?.colSpan ?? 1;
export const colsOf = (row: Cell[] | undefined): number => (row ?? []).reduce((n, c) => n + spanOf(c), 0);
/** The column the cell at `index` starts in. */
const columnOf = (row: Cell[], index: number): number => colsOf(row.slice(0, index));
/** The cell lying over a column: its index and the column it starts in. */
function covering(row: Cell[], column: number): { index: number; start: number } {
  let start = 0;
  for (let index = 0; index < row.length; index++) {
    const next = start + spanOf(row[index]);
    if (column < next) return { index, start };
    start = next;
  }
  return { index: row.length - 1, start: start - spanOf(row[row.length - 1]) };
}
const spanned = (c: Cell, span: number): Cell => {
  const out = { ...c };
  if (span > 1) out.colSpan = span; else delete out.colSpan;
  return out;
};

/** A cell as a one-paragraph document, so the text ops apply to it unchanged. */
export const cellDoc = (cell: Cell | undefined): RichDoc => ({
  version: 1,
  blocks: [{ type: "p", spans: cell?.spans ?? [], ...(cell?.align ? { align: cell.align } : {}) }],
});

/** The document with one cell's content replaced by what a one-block document holds (extra blocks become line breaks). */
export function withCell(d: RichDoc, ref: CellRef, sub: RichDoc): RichDoc {
  const spans: Span[] = [];
  sub.blocks.forEach((b, i) => { if (i) spans.push({ text: "\n" }); spans.push(...b.spans); });
  const head = sub.blocks[0];
  const align = head?.align && head.align !== "left" ? head.align : undefined;
  return mapCell(d, ref, (c) => spanned({ spans: normaliseSpans(spans), ...(align ? { align } : {}) }, spanOf(c)));
}

export function mapCell(d: RichDoc, ref: CellRef, fn: (c: Cell) => Cell): RichDoc {
  const t = d.blocks[ref.b];
  const cell = t?.rows?.[ref.r]?.[ref.c];
  if (!t?.rows || !cell) return d;
  const rows = t.rows.slice();
  const row = rows[ref.r].slice();
  row[ref.c] = fn(cell);
  rows[ref.r] = row;
  return replaceTable(d, ref.b, { ...t, rows });
}

function replaceTable(d: RichDoc, b: number, t: Block): RichDoc {
  const blocks = d.blocks.slice();
  blocks[b] = t;
  return withBlocks(d, blocks);
}

/** Add a row above (`where` 0) or below (1) row `r`. */
export function insertRow(d: RichDoc, b: number, r: number, where: 0 | 1): RichDoc {
  const t = d.blocks[b];
  if (!t?.rows || t.rows.length >= MAX_ROWS) return d;
  const cols = colsOf(t.rows[0]) || 1;
  const rows = t.rows.slice();
  rows.splice(r + where, 0, Array.from({ length: cols }, emptyCell));
  return replaceTable(d, b, { ...t, rows });
}
/** Add a column before (`where` 0) or after (1) cell `c` of row `r`. A merged cell lying across the new edge widens. */
export function insertCol(d: RichDoc, b: number, c: number, where: 0 | 1, r = 0): RichDoc {
  const t = d.blocks[b];
  const from = t?.rows?.[r];
  if (!t?.rows || !from || colsOf(t.rows[0]) >= MAX_COLS) return d;
  const edge = columnOf(from, c) + (where ? spanOf(from[c]) : 0);
  const rows = t.rows.map((row) => {
    const n = row.slice();
    if (edge >= colsOf(row)) { n.push(emptyCell()); return n; }
    const at = covering(row, edge);
    if (at.start < edge) n[at.index] = spanned(n[at.index], spanOf(n[at.index]) + 1);
    else n.splice(at.index, 0, emptyCell());
    return n;
  });
  return replaceTable(d, b, { ...t, rows });
}
/** Remove a row; the last row takes the table with it. */
export function deleteRow(d: RichDoc, b: number, r: number): Result | RichDoc {
  const t = d.blocks[b];
  if (!t?.rows) return d;
  if (t.rows.length <= 1) return deleteTable(d, b);
  const rows = t.rows.slice();
  rows.splice(r, 1);
  return replaceTable(d, b, { ...t, rows });
}
export function deleteCol(d: RichDoc, b: number, c: number, r = 0): Result | RichDoc {
  const t = d.blocks[b];
  const from = t?.rows?.[r];
  if (!t?.rows || !from) return d;
  if (colsOf(t.rows[0]) <= 1) return deleteTable(d, b);
  const column = columnOf(from, c);
  const rows = t.rows.map((row) => {
    const n = row.slice();
    const at = covering(row, column);
    if (spanOf(n[at.index]) > 1) n[at.index] = spanned(n[at.index], spanOf(n[at.index]) - 1);
    else n.splice(at.index, 1);
    return n;
  });
  return replaceTable(d, b, { ...t, rows });
}
/** Join a cell with the one after it in its row; both texts are kept. */
export function mergeRight(d: RichDoc, ref: CellRef): RichDoc {
  const t = d.blocks[ref.b];
  const row = t?.rows?.[ref.r];
  const [cell, next] = [row?.[ref.c], row?.[ref.c + 1]];
  if (!t?.rows || !row || !cell || !next) return d;
  const spans: Span[] = cell.spans.length && next.spans.length ? [...cell.spans, { text: " " }, ...next.spans] : [...cell.spans, ...next.spans];
  const joined = spanned({ ...cell, spans: normaliseSpans(spans) }, spanOf(cell) + spanOf(next));
  const rows = t.rows.slice();
  rows[ref.r] = [...row.slice(0, ref.c), joined, ...row.slice(ref.c + 2)];
  return replaceTable(d, ref.b, { ...t, rows });
}
/** Give a merged cell its columns back, as empty cells after it. */
export function splitCell(d: RichDoc, ref: CellRef): RichDoc {
  const t = d.blocks[ref.b];
  const row = t?.rows?.[ref.r];
  const cell = row?.[ref.c];
  if (!t?.rows || !row || !cell || spanOf(cell) < 2) return d;
  const rows = t.rows.slice();
  rows[ref.r] = [...row.slice(0, ref.c), spanned(cell, 1), ...Array.from({ length: spanOf(cell) - 1 }, emptyCell), ...row.slice(ref.c + 1)];
  return replaceTable(d, ref.b, { ...t, rows });
}
export function deleteTable(d: RichDoc, b: number): Result {
  const blocks = d.blocks.slice();
  blocks.splice(b, 1);
  const doc = withBlocks(d, blocks);
  return { doc, pos: { b: Math.min(b, doc.blocks.length - 1), o: 0 } };
}
export function toggleHead(d: RichDoc, b: number): RichDoc {
  const t = d.blocks[b];
  if (!t?.rows) return d;
  const n = { ...t };
  if (t.head) delete n.head; else n.head = true;
  return replaceTable(d, b, n);
}

/** Tab / Shift+Tab: the next or previous cell, `null` past the table's ends. */
export function stepCell(d: RichDoc, ref: CellRef, delta: 1 | -1): CellRef | null {
  const rows = d.blocks[ref.b]?.rows;
  if (!rows) return null;
  let { r, c } = ref;
  c += delta;
  if (c < 0) { if (--r < 0) return null; c = rows[r].length - 1; }
  else if (c >= rows[r].length) { if (++r >= rows.length) return null; c = 0; }
  return { b: ref.b, r, c };
}
/** The cell under (or over) this one: the one covering the same column in the row `delta` away. */
export function cellBelow(d: RichDoc, ref: CellRef, delta: 1 | -1): CellRef | null {
  const rows = d.blocks[ref.b]?.rows;
  const row = rows?.[ref.r];
  const next = rows?.[ref.r + delta];
  if (!row || !next) return null;
  return { b: ref.b, r: ref.r + delta, c: covering(next, columnOf(row, ref.c)).index };
}
