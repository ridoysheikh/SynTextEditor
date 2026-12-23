import { useState, type RefObject } from "react";
import type { Block } from "../core/model";
import { useIsoLayoutEffect } from "./primitives";

export interface BarPosition { top: number; left: number }
export interface BarTarget {
  surface: HTMLElement | null;
  scroller: HTMLElement | null;
  index: number | null;
  block: Block | undefined;
  visible: boolean;
}
/** Where a bar goes beside block `el`, in the scroller's content coordinates. */
export type PlaceBar = (el: HTMLElement, bar: HTMLElement, scroller: HTMLElement) => BarPosition;

const OFFSCREEN: BarPosition = { top: -9999, left: -9999 };

/** Keeps a bar beside its block as the surface resizes. `place` must be a stable function. */
export function useBarPosition(bar: RefObject<HTMLElement | null>, { surface, scroller, index, block, visible }: BarTarget, place: PlaceBar): BarPosition {
  const [pos, setPos] = useState<BarPosition | null>(null);
  useIsoLayoutEffect(() => {
    if (!visible || !surface || !scroller || index === null) { setPos(null); return; }
    const update = () => {
      const el = surface.children[index] as HTMLElement | undefined;
      if (el && bar.current) setPos(place(el, bar.current, scroller));
    };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(surface);
    return () => ro.disconnect();
  }, [visible, surface, scroller, index, block, place]);
  return pos ?? OFFSCREEN;
}
