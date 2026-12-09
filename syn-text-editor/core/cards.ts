/**
 * Cards: blocks made of a few named fields instead of a run of text — a callout, a button, a feature with a
 * picture, a testimonial, a signature, a banner. A card is data (`{ type: "card", card: "callout", data: { … } }`);
 * the card *kind* says which fields it has, how each is checked and how it is written as HTML. The editor fills the
 * fields in through a dialog, so a card is never half-edited in the page.
 *
 * Your own kinds are the extension point: `cards: [myKind]` on the editor (and the viewer, and `toHTML`) adds them or
 * replaces a built-in with the same id. A kind is plain data and pure functions, so it also runs on a server.
 *
 * `html(data, { inline })` writes the markup. `inline: true` is for email and other apps: tables with inline styles
 * and nothing that needs a stylesheet. `inline: false` writes `se-card-*` classes the library's stylesheet draws
 * (and themes). Always escape what you write — `esc`, `text` and `lines` are exported for that.
 */
import { safeColor, safeLink, safeSrc } from "./model";

export type CardFieldType = "text" | "textarea" | "url" | "image" | "select" | "color" | "switch";

export interface CardField {
  key: string;
  label: string;
  type: CardFieldType;
  /** `select`: the choices. */
  options?: { value: string; label: string }[];
  placeholder?: string;
  /** A line under the field in the dialog. */
  hint?: string;
  /** Longest value (default 200, 2000 for a textarea). */
  max?: number;
  /** Required: the card can't be saved without it. */
  required?: boolean;
  /** Shown only while another field has one of these values — `{ tone: ["info", "note"] }`. */
  when?: Record<string, string[]>;
}

export type CardData = Record<string, string>;

export interface CardRender {
  /** True for email and other apps: tables and inline styles. False: classes for the library's stylesheet. */
  inline: boolean;
}

export interface CardKind {
  id: string;
  label: string;
  /** One line shown in the picker. */
  description?: string;
  /** A lucide icon name from the built-in set (`"info"`, `"mouse-pointer-click"`, …) or any emoji. */
  icon?: string;
  fields: CardField[];
  /** What a new card starts with. */
  defaults?: CardData;
  /** The card as HTML. Must escape every value it writes. */
  html: (data: CardData, o: CardRender) => string;
  /** The card as plain text (search, counters, text-only email). Defaults to its text fields, one per line. */
  plain?: (data: CardData) => string;
}

// ── helpers a kind uses to write HTML safely ─────────────────────────────────

export const esc = (s: unknown): string =>
  String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
/** Escaped text with line breaks as `<br>`. */
export const lines = (s: unknown): string => esc(s).replace(/\r?\n/g, "<br>");
/** An element: `h("td", "se-x", "color:red", 'colspan="2"', inner)` — class in class mode, style in inline mode. */
export function h(inline: boolean, tag: string, cls: string, css: string, inner = "", attrs = ""): string {
  const own = inline ? (css ? ` style="${esc(css)}"` : "") : (cls ? ` class="${cls}"` : "");
  return `<${tag}${own}${attrs ? ` ${attrs}` : ""}>${inner}</${tag}>`;
}

// ── tone palettes (inline mode; class mode reads the same names from the stylesheet) ──

export const TONES = {
  info: { bg: "#eff6ff", edge: "#bfdbfe", ink: "#1e3a8a", accent: "#2563eb" },
  success: { bg: "#ecfdf5", edge: "#a7f3d0", ink: "#064e3b", accent: "#059669" },
  warning: { bg: "#fffbeb", edge: "#fde68a", ink: "#78350f", accent: "#d97706" },
  danger: { bg: "#fef2f2", edge: "#fecaca", ink: "#7f1d1d", accent: "#dc2626" },
  note: { bg: "#f4f4f5", edge: "#e4e4e7", ink: "#27272a", accent: "#52525b" },
} as const;
type Tone = keyof typeof TONES;
const tone = (v: string | undefined): Tone => (v && v in TONES ? (v as Tone) : "info");

const BUTTONS = {
  blue: { bg: "#2563eb", ink: "#ffffff" },
  dark: { bg: "#27272a", ink: "#ffffff" },
  green: { bg: "#059669", ink: "#ffffff" },
  red: { bg: "#dc2626", ink: "#ffffff" },
} as const;
type ButtonTone = keyof typeof BUTTONS;
const button = (v: string | undefined): ButtonTone => (v && v in BUTTONS ? (v as ButtonTone) : "blue");

const TABLE = 'role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"';
const FONT = "font-family:-apple-system,'Segoe UI',Helvetica,Arial,sans-serif";

/** A button as a link inside a table cell — the shape every mail client draws. */
function cta(inline: boolean, label: string, url: string, toneName: ButtonTone, outline: boolean, align = "left"): string {
  const t = BUTTONS[toneName];
  const css = outline
    ? `display:inline-block;padding:10px 20px;border:2px solid ${t.bg};border-radius:8px;color:${t.bg};font-size:15px;font-weight:600;line-height:20px;text-decoration:none;${FONT}`
    : `display:inline-block;padding:11px 22px;border-radius:8px;background-color:${t.bg};color:${t.ink};font-size:15px;font-weight:600;line-height:20px;text-decoration:none;${FONT}`;
  const link = h(inline, "a", `se-card-btn${outline ? " se-card-btn-outline" : ""}`, css, esc(label), `href="${esc(url)}" target="_blank" rel="noopener noreferrer"${inline ? "" : ` data-tone="${toneName}"`}`);
  return h(inline, "div", "se-card-actions", `margin:0;text-align:${align}`, link);
}

const pic = (inline: boolean, src: string | undefined, alt: string, size: number, round = false): string =>
  src ? `<img src="${esc(src)}" alt="${esc(alt)}"${inline ? ` width="${size}" style="display:block;border:0;width:${size}px;max-width:100%;height:auto;${round ? "border-radius:50%;" : "border-radius:8px;"}"` : ` class="se-card-img${round ? " se-card-round" : ""}" loading="lazy"`}>` : "";

// ── the built-in kinds ────────────────────────────────────────────────────────

const callout: CardKind = {
  id: "callout", label: "Callout", icon: "info", description: "A highlighted note, tip or warning",
  fields: [
    { key: "tone", label: "Kind", type: "select", options: [{ value: "info", label: "Information" }, { value: "success", label: "Good news" }, { value: "warning", label: "Warning" }, { value: "danger", label: "Important" }, { value: "note", label: "Plain note" }] },
    { key: "icon", label: "Emoji", type: "text", max: 4, placeholder: "💡", hint: "Optional — shown before the title." },
    { key: "title", label: "Title", type: "text", placeholder: "Good to know" },
    { key: "body", label: "Text", type: "textarea", required: true, placeholder: "What you want them to notice" },
  ],
  defaults: { tone: "info", icon: "💡", title: "Good to know", body: "" },
  html(d, { inline }) {
    const t = tone(d.tone);
    const c = TONES[t];
    const title = d.title ? h(inline, "div", "se-card-title", `margin:0 0 4px;font-size:16px;font-weight:700;line-height:22px;color:${c.ink}`, `${d.icon ? `${esc(d.icon)} ` : ""}${esc(d.title)}`) : "";
    const body = d.body ? h(inline, "div", "se-card-text", `margin:0;font-size:15px;line-height:23px;color:${c.ink}`, `${!d.title && d.icon ? `${esc(d.icon)} ` : ""}${lines(d.body)}`) : "";
    if (!inline) return `<div class="se-card-box" data-tone="${t}">${title}${body}</div>`;
    return `<table ${TABLE} style="margin:16px 0;border-collapse:separate"><tbody><tr><td style="padding:14px 16px;background-color:${c.bg};border:1px solid ${c.edge};border-left:4px solid ${c.accent};border-radius:8px;${FONT}">${title}${body}</td></tr></tbody></table>`;
  },
  plain: (d) => [d.title, d.body].filter(Boolean).join("\n"),
};

const buttonKind: CardKind = {
  id: "button", label: "Button", icon: "mouse-pointer-click", description: "A button that opens a link",
  fields: [
    { key: "label", label: "Button text", type: "text", required: true, placeholder: "Book a call", max: 60 },
    { key: "url", label: "Opens", type: "url", required: true, placeholder: "https://…" },
    { key: "tone", label: "Colour", type: "select", options: [{ value: "blue", label: "Blue" }, { value: "dark", label: "Dark" }, { value: "green", label: "Green" }, { value: "red", label: "Red" }] },
    { key: "style", label: "Style", type: "select", options: [{ value: "solid", label: "Filled" }, { value: "outline", label: "Outlined" }] },
    { key: "align", label: "Position", type: "select", options: [{ value: "left", label: "Left" }, { value: "center", label: "Centre" }, { value: "right", label: "Right" }] },
  ],
  defaults: { label: "Book a call", url: "", tone: "blue", style: "solid", align: "left" },
  html(d, { inline }) {
    const align = d.align === "center" || d.align === "right" ? d.align : "left";
    const inner = d.url ? cta(inline, d.label || "Open", d.url, button(d.tone), d.style === "outline", align) : "";
    if (!inline) return `<div class="se-card-row" data-align="${align}">${inner}</div>`;
    return `<table ${TABLE} style="margin:16px 0"><tbody><tr><td align="${align}" style="padding:0;text-align:${align}">${inner}</td></tr></tbody></table>`;
  },
  plain: (d) => (d.url ? `${d.label || "Open"}: ${d.url}` : d.label || ""),
};

const feature: CardKind = {
  id: "feature", label: "Feature", icon: "layout-panel-left", description: "A picture beside a title, text and a link",
  fields: [
    { key: "image", label: "Picture", type: "image" },
    { key: "title", label: "Title", type: "text", required: true, placeholder: "What it is" },
    { key: "body", label: "Text", type: "textarea", placeholder: "A line or two about it" },
    { key: "label", label: "Link text", type: "text", max: 60, placeholder: "Read more" },
    { key: "url", label: "Link", type: "url", placeholder: "https://…" },
    { key: "side", label: "Picture sits", type: "select", options: [{ value: "left", label: "On the left" }, { value: "right", label: "On the right" }, { value: "top", label: "Above" }] },
  ],
  defaults: { title: "", body: "", label: "Read more", side: "left" },
  html(d, { inline }) {
    const side = d.side === "right" || d.side === "top" ? d.side : "left";
    const link = d.url ? h(inline, "a", "se-card-link", "color:#2563eb;font-size:15px;font-weight:600;text-decoration:none", `${esc(d.label || "Read more")} →`, `href="${esc(d.url)}" target="_blank" rel="noopener noreferrer"`) : "";
    const text = [
      d.title && h(inline, "div", "se-card-title", `margin:0 0 6px;font-size:18px;font-weight:700;line-height:24px;color:#18181b`, esc(d.title)),
      d.body && h(inline, "div", "se-card-text", `margin:0 0 10px;font-size:15px;line-height:23px;color:#3f3f46`, lines(d.body)),
      link && h(inline, "div", "se-card-more", "margin:0", link),
    ].filter(Boolean).join("");
    const img = pic(inline, d.image, d.title || "", side === "top" ? 520 : 180);
    if (!inline) return `<div class="se-card-feature" data-side="${side}">${img ? `<div class="se-card-media">${img}</div>` : ""}<div class="se-card-body">${text}</div></div>`;
    const box = "padding:16px;background-color:#ffffff;border:1px solid #e4e4e7;border-radius:10px";
    if (side === "top" || !img) return `<table ${TABLE} style="margin:16px 0;border-collapse:separate"><tbody><tr><td style="${box};${FONT}">${img ? `<div style="margin:0 0 12px">${img}</div>` : ""}${text}</td></tr></tbody></table>`;
    const pictureCell = `<td width="180" valign="top" style="padding:0 ${side === "left" ? "16px 0 0" : "0 0 16px"}">${img}</td>`;
    const textCell = `<td valign="top" style="padding:0;${FONT}">${text}</td>`;
    return `<table ${TABLE} style="margin:16px 0;border-collapse:separate"><tbody><tr><td style="${box}"><table ${TABLE}><tbody><tr>${side === "left" ? pictureCell + textCell : textCell + pictureCell.replace("0 0 16px", "0 0 0 16px")}</tr></tbody></table></td></tr></tbody></table>`;
  },
  plain: (d) => [d.title, d.body, d.url && `${d.label || "Link"}: ${d.url}`].filter(Boolean).join("\n"),
};

const testimonial: CardKind = {
  id: "testimonial", label: "Testimonial", icon: "message-square-quote", description: "A customer's words and who said them",
  fields: [
    { key: "quote", label: "Their words", type: "textarea", required: true, placeholder: "What they said" },
    { key: "name", label: "Name", type: "text", placeholder: "Sam Rivera" },
    { key: "role", label: "Role, company", type: "text", placeholder: "Head of Product, Northwind" },
    { key: "image", label: "Photo", type: "image" },
  ],
  defaults: { quote: "", name: "", role: "" },
  html(d, { inline }) {
    const who = [
      d.name && h(inline, "div", "se-card-name", "margin:0;font-size:14px;font-weight:700;line-height:20px;color:#18181b", esc(d.name)),
      d.role && h(inline, "div", "se-card-role", "margin:0;font-size:13px;line-height:18px;color:#71717a", esc(d.role)),
    ].filter(Boolean).join("");
    const quote = d.quote ? h(inline, "div", "se-card-quote", "margin:0 0 12px;font-size:17px;line-height:26px;color:#27272a;font-style:italic", `“${lines(d.quote)}”`) : "";
    const photo = pic(inline, d.image, d.name || "", 44, true);
    if (!inline) return `<div class="se-card-testimonial">${quote}<div class="se-card-person">${photo}<div>${who}</div></div></div>`;
    const person = who || photo
      ? `<table ${TABLE}><tbody><tr>${photo ? `<td width="56" valign="middle" style="padding:0 12px 0 0">${photo}</td>` : ""}<td valign="middle" style="padding:0">${who}</td></tr></tbody></table>` : "";
    return `<table ${TABLE} style="margin:16px 0;border-collapse:separate"><tbody><tr><td style="padding:18px 20px;background-color:#fafafa;border:1px solid #e4e4e7;border-radius:10px;${FONT}">${quote}${person}</td></tr></tbody></table>`;
  },
  plain: (d) => [d.quote && `“${d.quote}”`, [d.name, d.role].filter(Boolean).join(", ")].filter(Boolean).join("\n"),
};

const signature: CardKind = {
  id: "signature", label: "Signature", icon: "signature", description: "Your name, role and contact details",
  fields: [
    { key: "image", label: "Photo or logo", type: "image" },
    { key: "name", label: "Name", type: "text", required: true },
    { key: "role", label: "Role", type: "text" },
    { key: "company", label: "Company", type: "text" },
    { key: "contact", label: "Contact lines", type: "textarea", placeholder: "+1 555 0100\nhello@example.com", max: 400 },
    { key: "url", label: "Website", type: "url", placeholder: "https://…" },
  ],
  defaults: { name: "", role: "", company: "", contact: "" },
  html(d, { inline }) {
    const rows = [
      d.name && h(inline, "div", "se-card-name", "margin:0;font-size:15px;font-weight:700;line-height:21px;color:#18181b", esc(d.name)),
      (d.role || d.company) && h(inline, "div", "se-card-role", "margin:0;font-size:14px;line-height:20px;color:#52525b", esc([d.role, d.company].filter(Boolean).join(" · "))),
      d.contact && h(inline, "div", "se-card-contact", "margin:4px 0 0;font-size:13px;line-height:19px;color:#71717a", lines(d.contact)),
      d.url && h(inline, "div", "se-card-more", "margin:2px 0 0", h(inline, "a", "se-card-link", "color:#2563eb;font-size:13px;text-decoration:none", esc(d.url.replace(/^https?:\/\//, "").replace(/\/$/, "")), `href="${esc(d.url)}" target="_blank" rel="noopener noreferrer"`)),
    ].filter(Boolean).join("");
    const photo = pic(inline, d.image, d.name || "", 64, true);
    if (!inline) return `<div class="se-card-signature">${photo}<div>${rows}</div></div>`;
    return `<table ${TABLE} style="margin:20px 0 8px"><tbody><tr>${photo ? `<td width="80" valign="top" style="padding:0 16px 0 0">${photo}</td>` : ""}<td valign="top" style="padding:0 0 0 ${photo ? 16 : 0}px;${photo ? "border-left:2px solid #e4e4e7;" : ""}${FONT}">${rows}</td></tr></tbody></table>`;
  },
  plain: (d) => [d.name, [d.role, d.company].filter(Boolean).join(", "), d.contact, d.url].filter(Boolean).join("\n"),
};

const banner: CardKind = {
  id: "banner", label: "Banner", icon: "rectangle-horizontal", description: "A bold band with a headline and a button",
  fields: [
    { key: "tone", label: "Colour", type: "select", options: [{ value: "dark", label: "Dark" }, { value: "blue", label: "Blue" }, { value: "green", label: "Green" }, { value: "light", label: "Light" }] },
    { key: "title", label: "Headline", type: "text", required: true, placeholder: "Ready when you are", max: 120 },
    { key: "body", label: "Text", type: "textarea" },
    { key: "label", label: "Button text", type: "text", max: 60, placeholder: "Book a call" },
    { key: "url", label: "Button opens", type: "url", placeholder: "https://…" },
    { key: "align", label: "Text", type: "select", options: [{ value: "left", label: "Left" }, { value: "center", label: "Centred" }] },
  ],
  defaults: { tone: "dark", title: "", body: "", label: "", align: "left" },
  html(d, { inline }) {
    const set = d.tone === "blue" ? { bg: "#2563eb", ink: "#ffffff", sub: "#dbeafe", btn: "#ffffff", btnInk: "#1e3a8a" }
      : d.tone === "green" ? { bg: "#047857", ink: "#ffffff", sub: "#d1fae5", btn: "#ffffff", btnInk: "#064e3b" }
      : d.tone === "light" ? { bg: "#f4f4f5", ink: "#18181b", sub: "#52525b", btn: "#18181b", btnInk: "#ffffff" }
      : { bg: "#27272a", ink: "#ffffff", sub: "#d4d4d8", btn: "#ffffff", btnInk: "#18181b" };
    const align = d.align === "center" ? "center" : "left";
    const tone_ = d.tone === "blue" || d.tone === "green" || d.tone === "light" ? d.tone : "dark";
    const title = d.title ? h(inline, "div", "se-card-title", `margin:0 0 8px;font-size:24px;font-weight:700;line-height:30px;color:${set.ink};text-align:${align}`, esc(d.title)) : "";
    const body = d.body ? h(inline, "div", "se-card-text", `margin:0 0 16px;font-size:16px;line-height:24px;color:${set.sub};text-align:${align}`, lines(d.body)) : "";
    const link = d.url && d.label
      ? h(inline, "div", "se-card-actions", `margin:0;text-align:${align}`, h(inline, "a", "se-card-btn", `display:inline-block;padding:11px 22px;border-radius:8px;background-color:${set.btn};color:${set.btnInk};font-size:15px;font-weight:600;line-height:20px;text-decoration:none;${FONT}`, esc(d.label), `href="${esc(d.url)}" target="_blank" rel="noopener noreferrer"`))
      : "";
    if (!inline) return `<div class="se-card-banner" data-tone="${tone_}" data-align="${align}">${title}${body}${link}</div>`;
    return `<table ${TABLE} style="margin:20px 0;border-collapse:separate"><tbody><tr><td style="padding:28px 28px;background-color:${set.bg};border-radius:12px;${FONT}">${title}${body}${link}</td></tr></tbody></table>`;
  },
  plain: (d) => [d.title, d.body, d.url && `${d.label || "Link"}: ${d.url}`].filter(Boolean).join("\n"),
};

/** The kinds every editor has. */
export const BUILTIN_CARDS: CardKind[] = [callout, buttonKind, feature, testimonial, signature, banner];

/** Kinds by id: the built-ins, then yours (a kind with a built-in's id replaces it). */
export function cardRegistry(extra?: readonly CardKind[] | null): Map<string, CardKind> {
  const m = new Map<string, CardKind>();
  for (const k of BUILTIN_CARDS) m.set(k.id, k);
  for (const k of extra ?? []) if (k && typeof k.id === "string" && /^[a-z][a-z0-9-]{0,31}$/.test(k.id)) m.set(k.id, k);
  return m;
}
const DEFAULT_REGISTRY = cardRegistry();
export const cardKind = (id: string | undefined, extra?: readonly CardKind[] | null): CardKind | undefined =>
  id ? (extra?.length ? cardRegistry(extra) : DEFAULT_REGISTRY).get(id) : undefined;

// ── checking what a card holds ────────────────────────────────────────────────

const fieldMax = (f: CardField) => f.max ?? (f.type === "textarea" ? 2000 : 200);

/** One value, made safe for its field — undefined when it has nothing worth keeping. */
export function cleanField(f: CardField, raw: unknown): string | undefined {
  if (f.type === "switch") return raw === true || raw === "1" || raw === "true" ? "1" : undefined;
  if (typeof raw !== "string") return undefined;
  // eslint-disable-next-line no-control-regex
  const v = raw.replace(/\r\n?/g, "\n").replace(/[\u0000-\u0008\u000b-\u001f\u007f]/g, "").trim();
  if (!v) return undefined;
  switch (f.type) {
    case "url": return safeLink(v);
    case "image": return safeSrc(v);
    case "color": return safeColor(v);
    case "select": return f.options?.some((o) => o.value === v) ? v : undefined;
    case "text": return v.replace(/\n+/g, " ").slice(0, fieldMax(f));
    default: return v.slice(0, fieldMax(f));
  }
}

/** A card's data kept to its kind's fields, each checked. */
export function cleanCardData(kind: CardKind, raw: unknown): CardData {
  const src = raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
  const out: CardData = {};
  for (const f of kind.fields) {
    const v = cleanField(f, src[f.key]);
    if (v !== undefined) out[f.key] = v;
  }
  return out;
}

/** Whether a field is shown (and kept) given the card's other values. */
export const fieldShown = (f: CardField, data: CardData): boolean =>
  !f.when || Object.entries(f.when).every(([k, vs]) => vs.includes(data[k] ?? ""));

/** What stops the card being saved, or null. */
export function cardProblem(kind: CardKind, data: CardData): string | null {
  for (const f of kind.fields) if (f.required && fieldShown(f, data) && !data[f.key]) return `${f.label} is needed`;
  return null;
}

/** A card's text for plain-text uses. */
export function cardPlain(kind: CardKind, data: CardData): string {
  if (kind.plain) return kind.plain(data);
  return kind.fields.filter((f) => f.type === "text" || f.type === "textarea").map((f) => data[f.key]).filter(Boolean).join("\n");
}

/** The kind's starting values. */
export const newCardData = (kind: CardKind): CardData => cleanCardData(kind, kind.defaults ?? {});

/**
 * A card block as HTML. The outer element carries the kind and the data, so the same HTML reads back into the same
 * card (`parseHtml`) — in either mode, and after the page's own styles have been applied.
 */
export function cardHtml(b: { card?: string; data?: CardData }, inline: boolean, extra?: readonly CardKind[] | null): string {
  const kind = cardKind(b.card, extra);
  if (!kind) return "";
  const data = cleanCardData(kind, b.data);
  const inner = kind.html(data, { inline });
  const own = `data-card="${esc(kind.id)}" data-cdata="${esc(JSON.stringify(data))}"`;
  return inline
    ? `<div ${own}>${inner}</div>`
    : `<div class="se-blk se-card se-k-${kind.id}" ${own}>${inner}</div>`;
}
