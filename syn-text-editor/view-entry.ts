// The server-safe half: the document model, HTML in and out, and the viewer. No hooks, no "use client", no
// editor — import from "@syntext/react/view" in a Server Component to render or convert stored documents.

export { SynTextView } from "./view/SynTextView";
export type { SynTextViewProps } from "./view/SynTextView";

export { toHTML, parseHtml, clipboardHtml } from "./core/html";
export { CODE_LANGUAGES, codeLanguage, detectLanguage, tokenize, codeLines, codeLabel, blockLanguage } from "./core/code";
export type { CodeLanguage, CodeOptions, CodeLine, CodePiece, Token, TokenKind } from "./core/code";
export { mountCode, codeTextOf } from "./view/code-mount";
export { copyText } from "./view/copy";
export type { HtmlOptions } from "./core/html";
export {
  BUILTIN_CARDS, cardRegistry, cardKind, cardHtml, cardPlain, cleanCardData, cleanField, cardProblem, newCardData, fieldShown, TONES as CARD_TONES, esc as cardEscape, lines as cardLines, h as cardElement,
} from "./core/cards";
export type { CardKind, CardField, CardFieldType, CardData, CardRender } from "./core/cards";

export {
  toDoc, isDoc, emptyDoc, isEmptyDoc, docToPlain, docLength, docWords, plainToDoc, cleanBlock, schemaOf, safeLink, safeSrc,
  ALL_FORMATS, BLOCK_LABEL, BLOCK_SIZE, SIZE_MIN, SIZE_MAX, MAX_INDENT, isAtom,
} from "./core/model";
export type {
  RichDoc, Block, Span, Marks, Cell, BlockType, TextType, AtomType, Align, ListKind, Toggle, MarkKey, Format, Schema,
} from "./core/model";
export { VideoPlayer } from "./view/VideoPlayer";
export type { VideoPlayerProps } from "./view/VideoPlayer";
export { safePoster } from "./core/model";
export { COLORS, HIGHLIGHTS, FONTS, SIZES, colorValue, resolveFonts, fontFamily, fontFaceCSS, fontStylesheets, usedFonts, loadFonts } from "./core/styles";
export type { Swatch, FontOption, FontFile, FontsConfig, ListNumbering } from "./core/styles";

/** Plain text of a stored value (a document, its JSON, or text). */
export { docToPlain as toPlainText } from "./core/model";

/** Presets are plain data — use `PRESETS.basic.formats` with `schemaOf` to validate on a server. */
export { PRESETS } from "./presets";
export type { PresetName, Preset, ToolId, ToolbarLayout } from "./presets";
