// Markdown in and out — its own entry (`@syntext/react/markdown`), so only hosts that use it carry the parser.
// Server-safe: no hooks, no "use client", no DOM.
export { parseMarkdown, toMarkdown, markdownKeeps, MARKDOWN_FORMATS } from "./core/markdown";
export type { MarkdownOptions } from "./core/markdown";
