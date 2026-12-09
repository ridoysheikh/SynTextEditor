"use client";
// ─── The editor's UI ──────────────────────────────────────────────────────────
// What `editor.render()` mounts: toolbar, find bar, the writing surface (the engine runs on it), the floating
// bar, status bar and dialogs. Everything reads the instance; nothing is passed in but the instance.

import { useEffect, useRef, useState } from "react";
import { useEditorValue } from "./hooks";
import { SynTextEditor, type RenderProps } from "./SynTextEditor";
import { FindBar, LinkDialog, MediaDetailsDialog, PreviewDialog, StatusBar } from "./UI/dialogs";
import { CardDialog } from "./UI/cards";
import { FloatBar } from "./UI/FloatBar";
import { CodeBar } from "./UI/CodeBar";
import { ContextMenu } from "./UI/ContextMenu";
import "./contextMenu";
import { MediaGallery } from "./UI/media/MediaGallery";
import { ComponentsContext, cx, LayerContext, TooltipHost, useEscape } from "./UI/primitives";
import { Toolbar } from "./UI/toolbar/Toolbar";
import { PRESETS } from "./presets";

const NO_COMPONENTS = {};
const len = (v: number | string | undefined) => (typeof v === "number" ? `${v}px` : v);

export function EditorView({ editor, className, style, pageHeader, pageFooter }: RenderProps & { editor: SynTextEditor }) {
  const c = editor.config;
  const surface = useRef<HTMLDivElement>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const [scroller, setScroller] = useState<HTMLDivElement | null>(null);
  const [surfaceEl, setSurfaceEl] = useState<HTMLDivElement | null>(null);
  const ui = useEditorValue(editor, ["ui"], (e) => e.getUI());
  const readOnly = useEditorValue(editor, ["ui"], (e) => e.isReadOnly());

  useEffect(() => {
    if (!surface.current) return;
    setSurfaceEl(surface.current);
    return editor.attach(surface.current);
  }, [editor]);

  // Leaving full screen with Escape (a dialog open on top closes first).
  useEffect(() => {
    if (!ui.fullscreen) return;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = overflow; };
  }, [ui.fullscreen]);
  useEscape(!!ui.fullscreen && !ui.modal, () => editor.toggleFullscreen(false));
  // The find bar closes on Escape pressed in the editor — before a host dialog around it takes the key.
  useEscape(!!ui.find, () => editor.toggleFind(false), () => [rootRef.current]);

  const statusbar = c.statusbar ?? PRESETS[c.preset ?? "full"].statusbar;
  const layer = { className: cx(editor.themeClass, c.classNames?.layer), style: { ...editor.varStyle, ...c.styles?.layer }, anchor: rootRef, portal: c.portal };
  const modal = ui.modal;
  // A sheet: asked for by the `page` option, or by giving the page a head or a foot.
  const sheet = c.page ?? (pageHeader || pageFooter ? {} : null);

  return (
    <ComponentsContext.Provider value={c.components ?? NO_COMPONENTS}>
    <LayerContext.Provider value={layer}>
      <TooltipHost>
        {() => (
          <div
            ref={rootRef}
            className={cx("se-root", editor.themeClass, c.classNames?.root, className)}
            style={{ ...editor.varStyle, ...c.styles?.root, ...style }}
            data-variant={c.variant ?? "default"}
            data-page={sheet ? "" : undefined}
            data-fullscreen={ui.fullscreen ? "" : undefined}
            data-disabled={readOnly ? "" : undefined}
            onKeyDown={(e) => {
              const mod = e.ctrlKey || e.metaKey;
              if (!mod || e.altKey) return;
              if (e.code === "KeyK" && !e.shiftKey && editor.schema.has("link") && !readOnly && surface.current?.contains(e.target as Node)) { e.preventDefault(); editor.openLink(); }
              if (e.code === "KeyF" && !e.shiftKey) { e.preventDefault(); editor.toggleFind(true); }
            }}
            onKeyDownCapture={(e) => {
              // The keyboard's Menu key, or Shift+F10: the context menu at the caret.
              if ((e.key === "ContextMenu" || (e.key === "F10" && e.shiftKey)) && surface.current?.contains(e.target as Node)) {
                if (editor.openContextMenu()) e.preventDefault();
              }
            }}
          >
            {editor.toolbar && (
              <Toolbar editor={editor} layout={editor.toolbar} className={c.classNames?.toolbar} style={c.styles?.toolbar}
                sticky={c.stickyToolbar} wrap={c.toolbarWrap} />
            )}
            {ui.find && <FindBar editor={editor} />}
            <div ref={setScroller} className="se-scroll" style={{ minHeight: len(c.minHeight) ?? (c.variant === "document" ? undefined : "8rem"), maxHeight: ui.fullscreen ? undefined : len(c.maxHeight) }}>
              {/* Always here, so turning the sheet on or off never remounts the surface the engine runs on. */}
              <div className="se-page" data-on={sheet ? "" : undefined}
                style={sheet ? { width: len(sheet.width), minHeight: len(sheet.minHeight), zoom: sheet.zoom } : undefined}>
                {pageHeader !== undefined && <div className="se-page-header">{pageHeader}</div>}
                <div
                  ref={surface}
                  id={c.id}
                  role="textbox"
                  aria-multiline="true"
                  aria-label={c.ariaLabel ?? "Rich text editor"}
                  aria-readonly={readOnly || undefined}
                  spellCheck={c.spellCheck ?? true}
                  data-placeholder={c.placeholder ?? ""}
                  suppressContentEditableWarning
                  className={cx("se-surface se-content", c.classNames?.surface, c.classNames?.content)}
                  style={{ ...(sheet?.padding !== undefined ? { padding: len(sheet.padding) } : {}), ...c.styles?.surface, ...c.styles?.content }}
                  onContextMenu={(e) => {
                    const cfg = c.contextMenu;
                    if (cfg === false) return;
                    if (e.shiftKey && (typeof cfg !== "object" || cfg.nativeWithShift !== false)) return;   // the browser's own
                    if (e.nativeEvent.button === 0 && e.nativeEvent.detail === 0 && e.clientX === 0 && e.clientY === 0) {
                      if (editor.openContextMenu()) e.preventDefault();                                     // from the keyboard
                      return;
                    }
                    if (editor.openContextMenu(e.clientX, e.clientY, e.target as Element)) e.preventDefault();
                  }}
                />
                {pageFooter !== undefined && <div className="se-page-footer">{pageFooter}</div>}
              </div>
              <FloatBar editor={editor} surface={surfaceEl} scroller={scroller} />
              <CodeBar editor={editor} surface={surfaceEl} scroller={scroller} />
            </div>
            {statusbar && <StatusBar editor={editor} className={c.classNames?.statusbar} style={c.styles?.statusbar} />}
            {modal?.kind === "gallery" && <MediaGallery editor={editor} filter={modal.filter} replace={modal.replace} thumbnailFor={modal.thumbnailFor} cardPick={modal.cardPick} onClose={() => editor.closeModal()} />}
            {modal?.kind === "link" && <LinkDialog editor={editor} onClose={() => editor.closeModal()} />}
            {modal?.kind === "media" && <MediaDetailsDialog editor={editor} index={modal.index} onClose={() => editor.closeModal()} />}
            {modal?.kind === "card" && <CardDialog key={`${modal.card}:${modal.index ?? "new"}`} editor={editor} card={modal.card} index={modal.index} draft={modal.draft} onClose={() => editor.closeModal()} />}
            {modal?.kind === "preview" && <PreviewDialog editor={editor} onClose={() => editor.closeModal()} />}
            <ContextMenu editor={editor} />
          </div>
        )}
      </TooltipHost>
    </LayerContext.Provider>
    </ComponentsContext.Provider>
  );
}

SynTextEditor.View = EditorView;
