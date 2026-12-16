import { describe, expect, it } from "vitest";
import { scrollDelta } from "../editor/caret";

const box = { top: 100, bottom: 300 };

describe("keeping the caret in view", () => {
  it("does nothing while the caret is inside the box", () => {
    expect(scrollDelta({ top: 150, bottom: 170 }, box)).toBe(0);
  });

  it("scrolls down by what hangs below the box, plus a little room", () => {
    expect(scrollDelta({ top: 330, bottom: 350 }, box, 8)).toBe(58);
  });

  it("scrolls up by what hangs above the box, plus a little room", () => {
    expect(scrollDelta({ top: 60, bottom: 80 }, box, 8)).toBe(-48);
  });

  it("a caret at the very edge is brought in too", () => {
    expect(scrollDelta({ top: 285, bottom: 300 }, box, 8)).toBe(8);
  });
});
