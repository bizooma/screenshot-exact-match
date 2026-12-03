import { describe, expect, it, vi } from "vitest";
import { revealStudioItem } from "@/lib/presenterhq/studio-scroll";

function panel(top: number, bottom: number, scrollTop = 0) {
  const container = document.createElement("div");
  container.scrollTop = scrollTop;
  container.getBoundingClientRect = () => ({ top, bottom, height: bottom - top }) as DOMRect;
  container.scrollTo = vi.fn();
  return container;
}
function item(top: number, bottom: number) {
  const element = document.createElement("div");
  element.getBoundingClientRect = () => ({ top, bottom, height: bottom - top }) as DOMRect;
  return element;
}
describe("Studio insertion scrolling", () => {
  it("reveals an inserted block below a scrolled canvas", () => {
    const canvas = panel(100, 700, 400);
    revealStudioItem(canvas, item(900, 1100));
    expect(canvas.scrollTo).toHaveBeenCalledWith({ top: 820, behavior: "instant" });
  });
  it("reveals a block inserted above the canvas viewport", () => {
    const canvas = panel(100, 700, 400);
    revealStudioItem(canvas, item(20, 80));
    expect(canvas.scrollTo).toHaveBeenCalledWith({ top: 300, behavior: "instant" });
  });
  it("preserves the existing scroll position for a visible block", () => {
    const canvas = panel(100, 700, 400);
    revealStudioItem(canvas, item(200, 500));
    expect(canvas.scrollTo).not.toHaveBeenCalled();
    expect(canvas.scrollTop).toBe(400);
  });
  it("aligns a tall inserted image block at its start rather than its end", () => {
    const canvas = panel(100, 700, 400);
    revealStudioItem(canvas, item(900, 1900));
    expect(canvas.scrollTo).toHaveBeenCalledWith({ top: 1180, behavior: "instant" });
  });
});