/** Reveal only in the owning Studio panel, never scroll the page or other panels. */
export function revealStudioItem(container: HTMLElement, item: HTMLElement) {
  const viewport = container.getBoundingClientRect();
  const target = item.getBoundingClientRect();
  const inset = 20;
  const top = viewport.top + inset;
  const bottom = viewport.bottom - inset;
  let offset = 0;
  if (target.height > bottom - top || target.top < top) offset = target.top - top;
  else if (target.bottom > bottom) offset = target.bottom - bottom;
  if (offset !== 0) container.scrollTo({ top: container.scrollTop + offset, behavior: "instant" });
}