"use client";

import { createContext, createElement, forwardRef, useContext, useEffect, useLayoutEffect, useRef, useState, type ComponentType, type CSSProperties, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";
import type React from "react";
import { cx } from "../core/styles";
import type {
  ButtonProps, FieldProps, MenuItemProps, MenuLabelProps, ModalProps, PopoverProps, SliderProps, SlotName, SynComponents,
  ToolButtonProps, TooltipProps,
} from "./slots";

export type { ToolButtonProps } from "./slots";
export { cx };

/** The host's replacements (the editor's `components` option), provided by the editor view. */
export const ComponentsContext = createContext<Partial<SynComponents>>({});

/** The slot `name`: the host's replacement when there is one (given `Default`), otherwise `Default` itself. */
export function overridable<P extends object>(name: SlotName, Default: ComponentType<P>): ComponentType<P> {
  function Slot(props: P) {
    const C = useContext(ComponentsContext)[name] as ComponentType<P & { Default: ComponentType<P> }> | undefined;
    return C ? createElement(C, { ...props, Default }) : createElement(Default, props);
  }
  Slot.displayName = `se(${name})`;
  return Slot;
}

/** useLayoutEffect in the browser, useEffect on a server (where layout effects only warn). */
export const useIsoLayoutEffect = typeof window !== "undefined" ? useLayoutEffect : useEffect;

/** Where layers are drawn — see the editor's `portal` option. */
export type PortalTarget = "auto" | "body" | HTMLElement | (() => HTMLElement | null | undefined);

/** The theme a portalled layer copies from its editor; `anchor` is an element inside the editor. */
export const LayerContext = createContext<{ className: string; style: CSSProperties; anchor?: { current: HTMLElement | null }; portal?: PortalTarget }>({ className: "", style: {} });

/** Modal hosts (Radix, MUI, a native `<dialog>`…) make everything outside themselves inert, so layers must be drawn inside. */
export const PORTAL_HOSTS = 'dialog[open], [data-se-portal], [aria-modal="true"], [role="dialog"], [role="alertdialog"]';

/** The element a layer of the editor at `anchor` is portalled into. */
export function layerHost(anchor: HTMLElement | null | undefined, portal: PortalTarget = "auto"): HTMLElement {
  if (typeof portal === "function") return portal() ?? document.body;
  if (portal && typeof portal === "object") return portal;
  if (portal === "body") return document.body;
  // Our own dialogs are never a host: a menu opened from one goes beside it.
  return (anchor?.closest(PORTAL_HOSTS) as HTMLElement | null) ?? document.body;
}

/**
 * Where a layer may draw, in viewport px. `x`/`y` is the origin of `position: fixed`, which a `transform`, `filter` or
 * `contain` on a host's dialog moves away from the viewport's.
 */
export interface LayerFrame { x: number; y: number; left: number; top: number; right: number; bottom: number; width: number; height: number }

function holdsFixed(el: Element): boolean {
  const st = getComputedStyle(el);
  return (st.transform !== "none" && st.transform !== "") || (st.perspective !== "none" && st.perspective !== "")
    || (st.filter !== "none" && st.filter !== "") || (!!st.backdropFilter && st.backdropFilter !== "none")
    || /paint|layout|strict|content/.test(st.contain || "") || /transform|perspective|filter/.test(st.willChange || "")
    || (!!st.containerType && st.containerType !== "normal");
}

export function layerFrame(inside: Element | null | undefined): LayerFrame {
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const frame = { x: 0, y: 0, left: 0, top: 0, right: vw, bottom: vh, width: vw, height: vh };
  const layer = inside?.closest(".se-layer");
  const probe = layer?.querySelector(":scope > .se-layer-probe");
  if (!layer || !probe) return frame;
  const at = probe.getBoundingClientRect();
  frame.x = at.left;
  frame.y = at.top;
  for (let el = layer.parentElement; el && el !== document.body && el !== document.documentElement; el = el.parentElement) {
    if (!holdsFixed(el)) continue;
    const st = getComputedStyle(el);
    if (st.overflowX !== "visible" || st.overflowY !== "visible") {
      const r = el.getBoundingClientRect();
      frame.left = Math.max(0, r.left);
      frame.top = Math.max(0, r.top);
      frame.right = Math.min(vw, r.right);
      frame.bottom = Math.min(vh, r.bottom);
      frame.width = Math.max(0, frame.right - frame.left);
      frame.height = Math.max(0, frame.bottom - frame.top);
    }
    break;
  }
  return frame;
}

// One listener on window, in the capture phase: a host dialog's own (on document) would otherwise close the whole dialog
// when Escape was meant for a menu inside the editor. The newest open thing closes first.
interface EscapeEntry { close: () => void; within?: () => (Element | null | undefined)[] }
const escapes: EscapeEntry[] = [];
function onEscape(e: KeyboardEvent) {
  if (e.key !== "Escape" || !escapes.length) return;
  for (let i = escapes.length - 1; i >= 0; i--) {
    const it = escapes[i];
    const scope = it.within?.();
    if (scope && !scope.some((el) => el && e.target instanceof Node && el.contains(e.target))) continue;
    e.preventDefault();
    e.stopPropagation();
    it.close();
    return;
  }
}
/** While `active`, Escape calls `close` and goes no further. `within` limits it to keys pressed inside those elements. */
export function useEscape(active: boolean, close: () => void, within?: () => (Element | null | undefined)[]) {
  const ref = useRef(close);
  ref.current = close;
  const scope = useRef(within);
  scope.current = within;
  useEffect(() => {
    if (!active || typeof window === "undefined") return;
    const entry: EscapeEntry = { close: () => ref.current(), within: scope.current ? () => scope.current!() : undefined };
    if (!escapes.length) window.addEventListener("keydown", onEscape, true);
    escapes.push(entry);
    return () => {
      const i = escapes.indexOf(entry);
      if (i >= 0) escapes.splice(i, 1);
      if (!escapes.length) window.removeEventListener("keydown", onEscape, true);
    };
  }, [active]);
}

/** Whether the nearest theme class above an element is `.dark` (Tailwind's class strategy), not `.se-light`. */
export function inheritsDark(el: HTMLElement | null | undefined): boolean {
  const dark = el?.closest(".dark, .se-dark");
  const light = el?.closest(".se-light, .light");
  return !!dark && (!light || dark.contains(light) === false);
}

/** A portal that keeps the editor's theme: its class, its `vars`, and the darkness it inherits from where it sits. */
export function Layer({ children }: { children: ReactNode }) {
  const { className, style, anchor, portal } = useContext(LayerContext);
  if (typeof document === "undefined") return null;
  const inherited = !/\bse-(dark|light|auto)\b/.test(className) && inheritsDark(anchor?.current) ? "se-dark" : "";
  return createPortal(
    <div className={cx("se-layer", className, inherited)} style={style}>
      <span className="se-layer-probe" aria-hidden />
      {children}
    </div>,
    layerHost(anchor?.current, portal),
  );
}

/** Keeps the editor's selection when a toolbar control is clicked. */
export const keep = (e: React.MouseEvent) => { e.preventDefault(); };

const TipContext = createContext<(tip: { text: string; kbd?: string; rect: DOMRect } | null) => void>(() => {});
export const TipProvider = TipContext.Provider;

/** Shows the tooltip a toolbar button asks for; one per editor. */
export function TooltipHost({ children }: { children: (show: (t: { text: string; kbd?: string; rect: DOMRect } | null) => void) => ReactNode }) {
  const [tip, setTip] = useState<{ text: string; kbd?: string; rect: DOMRect } | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>();
  const show = (t: { text: string; kbd?: string; rect: DOMRect } | null) => {
    clearTimeout(timer.current);
    if (!t) { setTip(null); return; }
    timer.current = setTimeout(() => setTip(t), 350);
  };
  useEffect(() => () => clearTimeout(timer.current), []);
  return (
    <TipProvider value={show}>
      {children(show)}
      {tip && (
        <Layer>
          <Tooltip {...tip} />
        </Layer>
      )}
    </TipProvider>
  );
}

function TooltipBase({ text, kbd, rect }: TooltipProps) {
  const ref = useRef<HTMLDivElement>(null);
  const [off, setOff] = useState({ x: 0, y: 0 });
  useIsoLayoutEffect(() => { const f = layerFrame(ref.current); setOff({ x: f.x, y: f.y }); }, [rect]);
  return (
    <div ref={ref} className="se-tip" role="tooltip" style={{ left: Math.max(4, rect.left + rect.width / 2) - off.x, top: rect.bottom + 6 - off.y, transform: "translateX(-50%)" }}>
      {text}{kbd && <kbd>{kbd}</kbd>}
    </div>
  );
}
/** The tooltip of toolbar buttons. Slot `Tooltip`. */
export const Tooltip = overridable("Tooltip", TooltipBase);

const ToolButtonBase = forwardRef<HTMLButtonElement, ToolButtonProps>(function ToolButtonBase({ label, kbd, active, open, wide, children, className, onMouseEnter, onMouseLeave, ...rest }, ref) {
  const tip = useContext(TipContext);
  return (
    <button
      ref={ref}
      type="button"
      aria-label={label}
      aria-pressed={active === undefined ? undefined : active}
      data-open={open ? "" : undefined}
      data-wide={wide ? "" : undefined}
      className={cx("se-btn", className)}
      onMouseDown={keep}
      onMouseEnter={(e) => { tip({ text: label, kbd, rect: e.currentTarget.getBoundingClientRect() }); onMouseEnter?.(e); }}
      onMouseLeave={(e) => { tip(null); onMouseLeave?.(e); }}
      onClickCapture={() => tip(null)}
      {...rest}
    >{children}</button>
  );
});

/** A toolbar button with a tooltip. Slot `ToolButton` — a replacement must pass its ref on to the button. */
export const ToolButton = forwardRef<HTMLButtonElement, ToolButtonProps>(function ToolButton(props, ref) {
  const C = useContext(ComponentsContext).ToolButton;
  return C ? createElement(C, { ...props, ref, Default: ToolButtonBase }) : createElement(ToolButtonBase, { ...props, ref });
});

export const Divider = overridable("Divider", function DividerBase() { return <span className="se-sep" aria-hidden />; });

/**
 * Where a panel of height `h` goes beside [start, end] on an axis of length `size`: after if it fits, else before, else
 * the roomier side. `max` is the room there.
 */
export function fitAxis(start: number, end: number, h: number, size: number, gap = 4, margin = 6): { at: number; max: number } {
  const after = size - end - gap - margin;
  const before = start - gap - margin;
  if (h <= after || after >= before) return { at: end + gap, max: Math.max(after, 0) };
  return { at: Math.max(margin, start - gap - Math.min(h, before)), max: before };
}

/** Scrolls the checked or highlighted row of a scrolling panel into view, without moving anything else. */
export function revealRow(panel: HTMLElement | null, sel = '[data-focus], [aria-checked="true"]') {
  const row = panel?.querySelector<HTMLElement>(sel);
  if (!panel || !row || panel.scrollHeight <= panel.clientHeight) return;
  const top = row.offsetTop;
  const bottom = top + row.offsetHeight;
  if (top < panel.scrollTop) panel.scrollTop = top - 4;
  else if (bottom > panel.scrollTop + panel.clientHeight) panel.scrollTop = bottom - panel.clientHeight + 4;
}

/**
 * A floating panel by `anchor`, kept on screen and scrolling when taller than its room. Closes on Escape, on a click
 * outside, and when the editor scrolls away.
 */
function PopoverBase({ anchor, open, onClose, children, align = "start", className, style, role = "dialog", label }: PopoverProps) {
  const ref = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState<{ left: number; top: number; room: number } | null>(null);
  const first = useRef(true);

  useIsoLayoutEffect(() => {
    if (!open || !anchor) { setPos(null); first.current = true; return; }
    const place = (e?: Event) => {
      const el = ref.current;
      if (e?.type === "scroll" && el && e.target instanceof Node && el.contains(e.target)) return;   // its own scroll
      const a = anchor.getBoundingClientRect();
      const w = el?.offsetWidth ?? 200;
      const h = el?.scrollHeight ?? 200;
      const f = layerFrame(el);
      let left = align === "end" ? a.right - w : align === "center" ? a.left + a.width / 2 - w / 2 : a.left;
      left = Math.max(f.left + 6, Math.min(left, f.right - w - 6));
      const y = fitAxis(a.top - f.top, a.bottom - f.top, h, f.height);
      setPos({ left: left - f.x, top: y.at + f.top - f.y, room: y.max });
    };
    place();
    const raf = requestAnimationFrame(() => {
      place();
      if (first.current) { first.current = false; revealRow(ref.current); }
    });
    // Content that grows (a section opening) re-fits the panel.
    const ro = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(() => place());
    for (const child of Array.from(ref.current?.children ?? [])) ro?.observe(child);
    window.addEventListener("resize", place);
    window.addEventListener("scroll", place, true);
    return () => {
      cancelAnimationFrame(raf);
      ro?.disconnect();
      window.removeEventListener("resize", place);
      window.removeEventListener("scroll", place, true);
    };
  }, [open, anchor, align]);

  useEffect(() => {
    if (!open) return;
    const down = (e: MouseEvent) => {
      const t = e.target as Node;
      if (ref.current?.contains(t) || anchor?.contains(t)) return;
      onClose();
    };
    document.addEventListener("mousedown", down, true);
    return () => { document.removeEventListener("mousedown", down, true); };
  }, [open, anchor, onClose]);
  useEscape(!!open, onClose);

  if (!open) return null;
  return (
    <Layer>
      <div ref={ref} role={role} aria-label={label} className={cx("se-popover", className)}
        style={{ ...style, left: pos?.left ?? -9999, top: pos?.top ?? -9999, ["--se-room" as string]: pos ? `${pos.room}px` : undefined }}>
        {children}
      </div>
    </Layer>
  );
}

export const Popover = overridable("Popover", PopoverBase);

/** A toolbar button that opens a popover — the state, the anchor and the wiring in one. */
export function PopoverButton({ label, kbd, icon, active, disabled, wide, children, align, panelClassName, buttonClassName, style }: {
  label: string;
  kbd?: string;
  icon: ReactNode;
  active?: boolean;
  disabled?: boolean;
  wide?: boolean;
  align?: "start" | "end" | "center";
  panelClassName?: string;
  buttonClassName?: string;
  style?: CSSProperties;
  children: (close: () => void) => ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const btn = useRef<HTMLButtonElement>(null);
  const close = () => setOpen(false);
  return (
    <>
      <ToolButton ref={btn} label={label} kbd={kbd} active={active} open={open} disabled={disabled} wide={wide}
        aria-haspopup="true" aria-expanded={open} className={buttonClassName} style={style} onClick={() => setOpen((o) => !o)}>
        {icon}
      </ToolButton>
      <Popover anchor={btn.current} open={open} onClose={close} align={align} className={panelClassName} label={label}>
        {children(close)}
      </Popover>
    </>
  );
}

function MenuItemBase({ children, icon, checked, danger, kbd, onSelect, disabled, style }: MenuItemProps) {
  return (
    <button type="button" role="menuitemradio" aria-checked={checked} data-danger={danger ? "" : undefined} disabled={disabled}
      className="se-menu-item" style={style} onMouseDown={keep} onClick={onSelect}>
      {icon}<span className="se-menu-text">{children}</span>{kbd && <span className="se-menu-kbd">{kbd}</span>}
    </button>
  );
}
export const MenuItem = overridable("MenuItem", MenuItemBase);
export const MenuSeparator = overridable("MenuSeparator", function MenuSeparatorBase() { return <div className="se-menu-sep" role="separator" />; });
export const MenuLabel = overridable("MenuLabel", function MenuLabelBase({ children }: MenuLabelProps) { return <div className="se-menu-label">{children}</div>; });

function ModalBase({ title, onClose, children, footer, width = 520, label, headExtra, variant = "dialog", kind }: ModalProps) {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const prev = document.activeElement as HTMLElement | null;
    const q = (s: string) => box.current?.querySelector<HTMLElement>(s);
    (q("[data-autofocus]") ?? q("input:not([type=hidden]):not([hidden]), textarea, select") ?? q(".se-modal-body button") ?? q("[data-close]"))?.focus();
    const key = (e: KeyboardEvent) => {
      if (e.key === "Tab" && box.current) {                     // keep Tab inside the dialog
        const f = Array.from(box.current.querySelectorAll<HTMLElement>("button:not(:disabled), input, textarea, select, [tabindex]:not([tabindex='-1'])"));
        if (!f.length) return;
        const i = f.indexOf(document.activeElement as HTMLElement);
        if (e.shiftKey && i <= 0) { e.preventDefault(); f[f.length - 1].focus(); }
        else if (!e.shiftKey && i === f.length - 1) { e.preventDefault(); f[0].focus(); }
      }
    };
    document.addEventListener("keydown", key, true);
    return () => {
      document.removeEventListener("keydown", key, true);
      // An editor restores its own caret (editor.closeModal); a bare focus() here would move it to the start.
      if (!prev?.closest?.(".se-surface")) prev?.focus?.({ preventScroll: true });
    };
  }, [onClose]);
  useEscape(true, onClose);
  // Inside a host's dialog the layer sits in that dialog's box: the backdrop still covers the screen.
  const backdrop = useRef<HTMLDivElement>(null);
  const [cover, setCover] = useState<CSSProperties | undefined>(undefined);
  useIsoLayoutEffect(() => {
    const f = layerFrame(backdrop.current);
    setCover(f.x || f.y ? { left: -f.x, top: -f.y, right: "auto", bottom: "auto", width: "100vw", height: "100vh" } : undefined);
  }, []);
  return (
    <Layer>
      <div ref={backdrop} className="se-backdrop" style={cover} data-variant={variant} onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
        <div ref={box} role="dialog" aria-modal="true" aria-label={label ?? (typeof title === "string" ? title : undefined)} className="se-modal" data-variant={variant} data-kind={kind} style={variant === "sheet" ? undefined : { maxWidth: width }}>
          <div className="se-modal-head">
            <h2 className="se-modal-title">{title}</h2>
            {headExtra}
            <button type="button" className="se-btn" aria-label="Close" data-close onClick={onClose}><X /></button>
          </div>
          {children}
          {footer && <div className="se-modal-foot">{footer}</div>}
        </div>
      </div>
    </Layer>
  );
}

/** A dialog. Slot `Modal` — every dialog (link, media details, gallery, preview) is drawn in it. */
export const Modal = overridable("Modal", ModalBase);

export const Button = overridable("Button", function ButtonBase({ tone, size, children, className, ...rest }: ButtonProps) {
  return <button type="button" data-tone={tone} data-size={size} className={cx("se-button", className)} {...rest}>{children}</button>;
});

export const Field = overridable("Field", function FieldBase({ label, children }: FieldProps) {
  return <label className="se-field"><span>{label}</span>{children}</label>;
});

/** A range control. `track` paints the track, such as a hue gradient. */
function SliderBase({ value, min = 0, max = 100, step = 1, onChange, label, valueText, track, className, style }: SliderProps) {
  const ref = useRef<HTMLDivElement>(null);
  const snap = (v: number) => Math.min(max, Math.max(min, Math.round((v - min) / step) * step + min));
  const at = (clientX: number) => {
    const r = ref.current!.getBoundingClientRect();
    return snap(min + ((clientX - r.left) / Math.max(r.width, 1)) * (max - min));
  };
  const pct = ((value - min) / (max - min || 1)) * 100;
  return (
    <div ref={ref} role="slider" tabIndex={0} aria-label={label} aria-valuemin={min} aria-valuemax={max} aria-valuenow={value}
      aria-valuetext={valueText} className={cx("se-slider", className)} data-track={track ? "" : undefined}
      style={{ ...style, ["--se-slider-pct" as string]: `${pct}%`, ...(track ? { ["--se-slider-track" as string]: track } : {}) }}
      onPointerDown={(e) => {
        if (e.button !== 0) return;
        e.preventDefault();
        e.currentTarget.focus({ preventScroll: true });
        e.currentTarget.setPointerCapture(e.pointerId);
        onChange(at(e.clientX));
      }}
      onPointerMove={(e) => { if (e.currentTarget.hasPointerCapture(e.pointerId)) onChange(at(e.clientX)); }}
      onKeyDown={(e) => {
        const big = step * 10;
        const next = e.key === "ArrowRight" || e.key === "ArrowUp" ? value + step
          : e.key === "ArrowLeft" || e.key === "ArrowDown" ? value - step
          : e.key === "PageUp" ? value + big : e.key === "PageDown" ? value - big
          : e.key === "Home" ? min : e.key === "End" ? max : null;
        if (next === null) return;
        e.preventDefault();
        e.stopPropagation();
        onChange(snap(next));
      }}>
      <span className="se-slider-track"><span className="se-slider-fill" /></span>
      <span className="se-slider-thumb" />
    </div>
  );
}
export const Slider = overridable("Slider", SliderBase);
