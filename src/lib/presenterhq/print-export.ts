import { calculate, formatCalculation } from "./calculator";
import type { CalculatorConfig } from "./interactive-schema";
import type { ContentBlock, PresentationDocument } from "./studio-schema";
import { visibleInMode } from "./present-scenes";

/** Original default assumptions and their calculated results, for static printed output. */
export function staticCalculator(c: CalculatorConfig) {
  const { values, errors } = calculate(c);
  return {
    assumptions: c.inputs.map(i => ({ label: i.label, value: formatCalculation(i.default, i.type, c.currency) })),
    results: c.outputs.map(o => ({ label: o.label, value: errors[o.key] ? "Unavailable" : formatCalculation(values[o.key] ?? 0, o.format, c.currency) })),
  };
}

/** Blocks that belong in print: visible in Explore, excluding viewer-response forms and layout spacing. */
export function printableBlocks(blocks: ContentBlock[]) {
  return blocks.filter(b => visibleInMode(b, "explore") && b.type !== "feedback" && b.type !== "spacer");
}
export const printableChapters = (doc: PresentationDocument) => doc.chapters.filter(c => !c.hidden);
export const DEFAULT_CONFIDENTIALITY = "Confidential — prepared for authorized recipients only.";
