/**
 * Markdown in and out (GitHub-flavoured), pure strings — runs on a server and in the browser.
 *
 * The document model is smaller than Markdown in a few places (quotes hold only text, headings stop at 4, a picture
 * is a block of its own) and larger in others (underline, colour, size and alignment have no Markdown). Use
 * `MARKDOWN_FORMATS` as the editor's formats so nothing can be made that would not be written, and ask
 * `markdownKeeps` before opening someone's file: it says whether reading and writing it back renders the same page.
 *
 * Text is never turned into HTML: raw HTML in a source is read as text, and only http(s), mailto, tel and relative
 * addresses are kept.
 */
import { Marked, type Token, type Tokens } from "marked";
import { codeLanguage } from "./code";
import { docToPlain, isAtom, normaliseSpans, sameMarks, schemaOf, toDoc, type Block, type Cell, type Format, type Marks, type RichDoc, type Span } from "./model";

/** Everything Markdown can say — an editor set to these writes a document `toMarkdown` loses nothing of. */
export const MARKDOWN_FORMATS: Format[] = [
  "bold", "italic", "strike", "code", "link", "p", "h1", "h2", "h3", "h4", "quote", "bullet", "ordered", "check", "indent",
  "hr", "image", "table",
  "align",     // for table columns; a paragraph's alignment has no Markdown and is not written
];

export interface MarkdownOptions {
  /** A single newline is a line break (chat-like text), instead of Markdown's usual soft wrap. */
  breaks?: boolean;
}

// ── in ───────────────────────────────────────────────────────────────────────

const ENTITIES: Record<string, string> = {
  amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", copy: "©", reg: "®", trade: "™", mdash: "—",
  ndash: "–", hellip: "…", larr: "←", rarr: "→", times: "×",
};
const decode = (s: string) => s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (all, name: string) => {
  if (name[0] !== "#") return ENTITIES[name] ?? all;
  const n = name[1] === "x" || name[1] === "X" ? parseInt(name.slice(2), 16) : parseInt(name.slice(1), 10);
  return n > 0 && n <= 0x10ffff ? String.fromCodePoint(n) : all;
});

/** A link or picture address as the model keeps it, or nothing when it isn't one this reads. */
function address(href: string): string | undefined {
  const v = (href || "").trim();
  if (!v) return undefined;
  const scheme = /^([a-z][a-z0-9+.-]*):/i.exec(v.replace(/[\u0000- ]/g, ""))?.[1]?.toLowerCase();
  if (scheme) return ["http", "https", "mailto", "tel"].includes(scheme) ? v : undefined;
  return /^(\/|#|\.\/|\.\.\/)/.test(v) ? v : `./${v}`;      // `a.md` is a file next door, not the site a.md
}

type Piece = Span | Block;                                   // inline content: text, or a picture that breaks the line
const isPicture = (p: Piece): p is Block => "type" in p;

function inline(tokens: Token[] | undefined, marks: Marks, breaks: boolean): Piece[] {
  const out: Piece[] = [];
  const text = (t: string, m: Marks = marks) => { if (t) out.push({ ...m, text: t }); };
  for (const raw of tokens ?? []) {
    const t = raw as Tokens.Generic;
    switch (t.type) {
      case "strong": out.push(...inline(t.tokens, { ...marks, bold: true }, breaks)); break;
      case "em": out.push(...inline(t.tokens, { ...marks, italic: true }, breaks)); break;
      case "del": out.push(...inline(t.tokens, { ...marks, strike: true }, breaks)); break;
      case "codespan": text(t.text, { ...marks, code: true }); break;
      case "br": text("\n"); break;
      case "escape": text(decode(t.text)); break;
      case "link": {
        const link = address(t.href);
        out.push(...inline(t.tokens, link ? { ...marks, link } : marks, breaks));
        break;
      }
      case "image": {
        const src = address(t.href);
        if (!src) { text(t.text); break; }
        out.push({
          type: "image", src, spans: [], ...(t.text ? { alt: decode(t.text) } : {}),
          ...(t.title ? { caption: decode(t.title) } : {}), ...(marks.link ? { link: marks.link } : {}),
        });
        break;
      }
      case "checkbox": break;
      default:
        if (t.tokens?.length) out.push(...inline(t.tokens, marks, breaks));
        else text(t.type === "html" ? t.raw : decode(t.text ?? t.raw ?? "").replace(/\n/g, breaks ? "\n" : " "));
    }
  }
  return out;
}

/** Inline content as blocks of `like`; a picture in the middle of a line ends it and starts another. */
function blocksOf(pieces: Piece[], like: Omit<Block, "spans">): Block[] {
  const out: Block[] = [];
  let spans: Span[] = [];
  const flush = () => {
    const kept = normaliseSpans(spans);
    if (kept.some((s) => s.text.trim())) out.push({ ...like, spans: kept });
    spans = [];
  };
  for (const p of pieces) {
    if (isPicture(p)) { flush(); out.push(p); } else spans.push(p);
  }
  flush();
  return out;
}
const spansOf = (pieces: Piece[]): Span[] =>
  normaliseSpans(pieces.map((p) => (isPicture(p) ? { text: p.alt ?? "", link: p.src } : p)));

function readList(list: Tokens.List, depth: number, breaks: boolean): Block[] {
  const out: Block[] = [];
  for (const item of list.items) {
    const kind = item.task ? "check" : list.ordered ? "ordered" : "bullet";
    const like = {
      type: "p" as const, list: kind as Block["list"], ...(depth ? { indent: depth } : {}),
      ...(item.task && item.checked ? { checked: true as const } : {}),
    };
    let lead: Piece[] = [];
    const after: Block[] = [];
    for (const raw of item.tokens) {
      const t = raw as Tokens.Generic;
      if (t.type === "list") after.push(...readList(t as Tokens.List, depth + 1, breaks));
      else if (t.type === "text" || t.type === "paragraph") {
        const pieces = inline(t.tokens ?? [t as Token], {}, breaks);
        lead = lead.length ? [...lead, { text: "\n\n" }, ...pieces] : pieces;
      } else if (t.type !== "space" && t.type !== "checkbox") after.push(...read([t as Token], breaks));
    }
    const own = blocksOf(lead, like);
    out.push(...(own.length ? own : [{ ...like, spans: [] }]), ...after);
  }
  return out;
}

function read(tokens: Token[], breaks: boolean): Block[] {
  const out: Block[] = [];
  for (const raw of tokens) {
    const t = raw as Tokens.Generic;
    switch (t.type) {
      case "space": case "def": break;
      case "heading": {
        const type = `h${Math.min(4, t.depth)}` as "h1";
        out.push(...blocksOf(inline(t.tokens, {}, breaks), { type }));
        break;
      }
      case "paragraph": case "text":
        out.push(...blocksOf(inline(t.tokens ?? [t as Token], {}, breaks), { type: "p" }));
        break;
      case "code": {
        const [lang = "", ...title] = String(t.lang ?? "").trim().split(/\s+/);
        out.push({
          type: "code", spans: t.text ? [{ text: t.text }] : [], ...(lang ? { lang } : {}),
          ...(title.length ? { title: title.join(" ") } : {}),
        });
        break;
      }
      case "blockquote": {
        const inner = read(t.tokens ?? [], breaks);
        const spans: Span[] = [];
        inner.forEach((b, i) => {
          if (isAtom(b)) return;
          if (i) spans.push({ text: "\n\n" });
          spans.push(...b.spans);
        });
        out.push({ type: "quote", spans: normaliseSpans(spans) });
        out.push(...inner.filter(isAtom));
        break;
      }
      case "list": out.push(...readList(t as Tokens.List, 0, breaks)); break;
      case "hr": out.push({ type: "hr", spans: [] }); break;
      case "table": {
        const table = t as Tokens.Table;
        const cell = (c: Tokens.TableCell): Cell => ({
          spans: spansOf(inline(c.tokens, {}, breaks)),
          ...(c.align === "center" || c.align === "right" ? { align: c.align } : {}),
        });
        out.push({ type: "table", spans: [], head: true, rows: [table.header.map(cell), ...table.rows.map((r) => r.map(cell))] });
        break;
      }
      default: {
        const text = String(t.raw ?? "").trim();
        if (text) out.push({ type: "p", spans: [{ text }] });
      }
    }
  }
  return out;
}

const parser = (breaks: boolean) => new Marked({ gfm: true, breaks });

/** Markdown → blocks. Pass them through `toDoc` (with your schema) before handing them to an editor. */
export function parseMarkdown(source: string, opts: MarkdownOptions = {}): Block[] {
  const breaks = !!opts.breaks;
  return read(parser(breaks).lexer((source || "").replace(/\r\n?/g, "\n")) as Token[], breaks);
}

// ── out ──────────────────────────────────────────────────────────────────────

const BREAK = "\u0001";                                      // a line break, until we know how to write it

function escapeText(text: string, inLink: boolean): string {
  let s = text.replace(/\\/g, "\\\\").replace(/([`*~])/g, "\\$1")
    .replace(/(?<![\p{L}\p{N}])_|_(?![\p{L}\p{N}])/gu, "\\_")
    .replace(/<(?=[A-Za-z!/?])/g, "\\<")
    .replace(/&(?=#?\w+;)/g, "\\&");
  s = inLink ? s.replace(/([[\]])/g, "\\$1") : s.replace(/\](?=[([:])/g, "\\]");
  return s;
}

function codeSpan(text: string): string {
  const longest = Math.max(0, ...(text.match(/`+/g) ?? []).map((r) => r.length));
  const fence = "`".repeat(longest + 1);
  const pad = text.startsWith("`") || text.endsWith("`") ? " " : "";
  return `${fence}${pad}${text}${pad}${fence}`;
}

/** An address as it is written: `./` goes (a relative address is relative without it), awkward ones are bracketed. */
function dest(href: string): string {
  const bare = href.startsWith("./") && !/^[^/]*:/.test(href.slice(2)) ? href.slice(2) : href;
  return /[\s()<>]/.test(bare) ? `<${bare.replace(/[<>]/g, encodeURIComponent)}>` : bare;
}

const WRAPS = ["bold", "italic", "strike", "link"] as const;   // on a tie the earlier one is outside: **[a](b)**
const DELIMITER = { bold: "**", italic: "*", strike: "~~" } as const;
const WORD = /[\p{L}\p{N}]/u;

function writeSpans(spans: Span[], open: Set<string> = new Set()): string {
  let out = "";
  let i = 0;
  while (i < spans.length) {
    const s = spans[i];
    // of the marks this span starts, wrap the one that reaches furthest, so the others nest inside it
    let mark: (typeof WRAPS)[number] | undefined;
    let end = i + 1;
    for (const m of WRAPS) {
      if (!s[m] || open.has(m)) continue;
      let j = i + 1;
      while (j < spans.length && spans[j][m] === s[m]) j++;
      if (!mark || j > end) { mark = m; end = j; }
    }
    if (!mark) {
      const text = s.text.split("\n").map((part) => (!part ? "" : s.code ? codeSpan(part) : escapeText(part, open.has("link"))));
      out += text.join(BREAK);
      i++;
      continue;
    }
    const run = spans.slice(i, end);
    i = end;
    const raw = run.map((r) => r.text).join("");
    if (mark === "link" && raw === s.link && /^https?:\/\/[^\s()<>]+[\w/]$/.test(raw) && run.every((r) => sameMarks(r, s)) && !open.size && !s.bold && !s.italic && !s.strike && !s.code) {
      out += raw;                                            // a bare address stays bare
      continue;
    }
    let inner = writeSpans(run, new Set([...open, mark]));
    if (mark === "link") { out += `[${inner}](${dest(s.link!)})`; continue; }
    // delimiters must touch the words they wrap
    let before = /^[\s\u0001]*/.exec(inner)![0];
    inner = inner.slice(before.length);
    let after = /[\s\u0001]*$/.exec(inner)![0];
    inner = inner.slice(0, inner.length - after.length);
    if (!inner) { out += before + after; continue; }
    const prev = (out + before).slice(-1);
    const next = after ? after[0] : spans[i]?.text[0] ?? "";
    const tail = /(?<!\\)[.,;:!?]+$/.exec(inner)?.[0];
    if (tail && WORD.test(next) && tail.length < inner.length) { inner = inner.slice(0, -tail.length); after = tail + after; }
    const head = /^[.,;:!?]+/.exec(inner)?.[0];
    if (head && WORD.test(prev) && head.length < inner.length) { inner = inner.slice(head.length); before += head; }
    out += `${before}${DELIMITER[mark]}${inner}${DELIMITER[mark]}${after}`;
  }
  return out;
}

/** A line that would start a block of its own (heading, list, quote, rule) is escaped so it stays text. */
const guard = (line: string) => line.replace(/^\s+/, "")
  .replace(/^(#{1,6})(?=\s|$)/, "\\$1")
  .replace(/^>/, "\\>")
  .replace(/^([-+])(?=\s|$)/, "\\$1")
  .replace(/^(\d{1,9})([.)])(?=\s|$)/, "$1\\$2")
  .replace(/^([-=])(?=[-= ]*$)/, "\\$1");

/** Spans as lines of Markdown, each safe at the start of a line, joined by line breaks. */
function lines(spans: Span[], breaks: boolean): string[] {
  const parts = writeSpans(spans).replace(/^[\u0001\s]+|[\u0001\s]+$/g, "").split(BREAK).map(guard);
  return parts.map((p, i) => {
    if (i === parts.length - 1 || breaks) return p;
    return p && parts[i + 1] ? `${p}\\` : p;
  });
}
const oneLine = (spans: Span[]) => writeSpans(spans).replace(/\u0001/g, " ").trim();

function writeTable(b: Block): string {
  const rows = b.rows ?? [];
  if (!rows.length) return "";
  const cells = (row: Cell[]) => row.flatMap((c) => [oneLine(c.spans).replace(/\|/g, "\\|"), ...Array((c.colSpan ?? 1) - 1).fill("")]);
  const line = (r: string[]) => `| ${r.join(" | ")} |`;
  const head = cells(rows[0]);
  const rule = rows[0].flatMap((c) => [c.align === "center" ? ":---:" : c.align === "right" ? "---:" : "---", ...Array((c.colSpan ?? 1) - 1).fill("---")]);
  return [line(head), line(rule), ...rows.slice(1).map((r) => line(cells(r)))].join("\n");
}

function writeBlock(b: Block, breaks: boolean): string {
  switch (b.type) {
    case "hr": return "---";
    case "image": {
      const alt = (b.alt ?? "").replace(/([[\]\\])/g, "\\$1");
      const title = b.caption ? ` "${b.caption.replace(/"/g, "\\\"")}"` : "";
      const img = `![${alt}](${dest(b.src!)}${title})`;
      return b.link ? `[${img}](${dest(b.link)})` : img;
    }
    case "video": case "file": return `[${escapeText(b.name || b.caption || b.src!, true)}](${dest(b.src!)})`;
    case "table": return writeTable(b);
    // Markdown has no cards (MARKDOWN_FORMATS leaves them out, so none is made): a stray one is its text.
    case "card": return (docToPlain({ version: 1, blocks: [b] }) ?? "").split("\n").map((l) => escapeText(l, true)).join("\n\n");
    case "code": {
      const text = b.spans.map((s) => s.text).join("");
      const longest = Math.max(2, ...(text.match(/^\s*`{3,}/gm) ?? []).map((r) => r.trim().length));
      const fence = "`".repeat(longest + 1);
      const info = [b.lang, b.title].filter(Boolean).join(" ");
      return `${fence}${info}\n${text}\n${fence}`;
    }
    case "quote": return lines(b.spans, breaks).map((l) => (l ? `> ${l}` : ">")).join("\n");
    case "p": return lines(b.spans, breaks).join("\n");
    default: {
      const text = oneLine(b.spans);
      return text ? `${"#".repeat(Number(b.type.slice(1)))} ${text}` : "";
    }
  }
}

/** A document → Markdown. Marks Markdown has no word for (underline, colour, size, alignment) are not written. */
export function toMarkdown(doc: { blocks: Block[] } | null | undefined, opts: MarkdownOptions = {}): string {
  if (!doc) return "";
  const breaks = !!opts.breaks;
  let out = "";
  let inList = false;
  let numbered = false;                                      // the kind of the open top-level list
  const widths: number[] = [];                               // how wide each open list level's marker is
  const counts: number[] = [];
  for (const b of doc.blocks) {
    if (b.list) {
      const depth = Math.min(b.indent ?? 0, widths.length);  // a list can't jump two levels in Markdown
      widths.length = depth;
      counts.length = depth + 1;
      if (b.list === "ordered") counts[depth] = (counts[depth] ?? 0) + 1;
      else counts[depth] = 0;
      const marker = b.list === "ordered" ? `${counts[depth]}. ` : "- ";
      const pad = " ".repeat(widths.reduce((n, w) => n + w, 0));
      const box = b.list === "check" ? (b.checked ? "[x] " : "[ ] ") : "";
      const hang = pad + " ".repeat(marker.length);
      const body = lines(b.spans, breaks).map((l, i) => (i ? `${hang}${l}` : l)).join("\n");
      widths[depth] = marker.length;
      const fresh = depth === 0 && numbered !== (b.list === "ordered");
      if (depth === 0) numbered = b.list === "ordered";
      out += `${out ? (inList && !fresh ? "\n" : "\n\n") : ""}${pad}${marker}${box}${body}`;
      inList = true;
      continue;
    }
    widths.length = 0;
    counts.length = 0;
    const written = writeBlock(b, breaks);
    if (!written) continue;
    out += `${out ? "\n\n" : ""}${written}`;
    inList = false;
  }
  return out ? `${out}\n` : "";
}

// ── is it safe to edit? ──────────────────────────────────────────────────────

/** The page a source renders to, with the differences that don't show taken out. */
function page(source: string, breaks: boolean): string {
  return (parser(breaks).parse(source, { async: false }) as string)
    .replace(/class="language-([^"\s]+)[^"]*"/g, (_, l: string) => `class="language-${codeLanguage(l)?.id ?? l}"`)
    .replace(/(href|src)="\.\//g, '$1="')
    .replace(/<a ([^>]*)><(strong|em|del)>([^<]*)<\/\2><\/a>/g, "<$2><a $1>$3</a></$2>")   // bold link, either way round
    .replace(/<li>\s*<p>/g, "<li>").replace(/<\/p>\s*(?=<\/li>|<ul|<ol)/g, "")   // loose and tight lists read alike
    .replace(/\s+/g, " ").replace(/> </g, "><").replace(/ (?=<\/)/g, "").trim();
}

/**
 * Whether reading this Markdown into an editor (limited to `MARKDOWN_FORMATS`) and writing it back renders the same
 * page. False means editing it visually would change it: offer the source instead.
 */
export function markdownKeeps(source: string, opts: MarkdownOptions = {}): boolean {
  const doc = toDoc({ version: 1, blocks: parseMarkdown(source, opts) } satisfies RichDoc, schemaOf(MARKDOWN_FORMATS));
  return page(source, !!opts.breaks) === page(toMarkdown(doc, opts), !!opts.breaks);
}
