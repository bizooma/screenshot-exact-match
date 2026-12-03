import type { CSSProperties } from "react";
import { contrastRatio, type Branding } from "./studio-schema";

const DARK_BACKGROUND = "#0B1E2D";
const DARK_TEXT = "#F5F8FC";
const LIGHT_BACKGROUND = "#FFFFFF";
const LIGHT_TEXT = "#101F30";
const DEFAULT_PRIMARY = "#14D8B8";

function mix(foreground: string, background: string, foregroundWeight: number) {
  const channel = (index: number) => {
    const fg = parseInt(foreground.slice(index, index + 2), 16);
    const bg = parseInt(background.slice(index, index + 2), 16);
    return Math.round(fg * foregroundWeight + bg * (1 - foregroundWeight)).toString(16).padStart(2, "0");
  };
  return `#${channel(1)}${channel(3)}${channel(5)}`;
}

function readableText(background: string, preferred: string | undefined, theme: Branding["theme"]) {
  if (preferred && contrastRatio(preferred, background) >= 4.5) return preferred;
  const themed = theme === "dark" ? DARK_TEXT : LIGHT_TEXT;
  if (contrastRatio(themed, background) >= 4.5) return themed;
  return contrastRatio(DARK_TEXT, background) >= contrastRatio(LIGHT_TEXT, background) ? DARK_TEXT : LIGHT_TEXT;
}

/** Interface-only colors: brand colors remain untouched in the presentation canvas. */
export function playerChromeStyle(brand: Branding): CSSProperties {
  const background = brand.background ?? (brand.theme === "dark" ? DARK_BACKGROUND : LIGHT_BACKGROUND);
  const text = readableText(background, brand.text, brand.theme);
  let selected = mix(text, background, 0.08);
  if (contrastRatio(text, selected) < 4.5) selected = background;

  const primary = brand.primary ?? DEFAULT_PRIMARY;
  const accent = contrastRatio(primary, background) >= 4.5 && contrastRatio(primary, selected) >= 4.5 ? primary : text;
  const mixedMuted = mix(text, background, 0.74);
  const muted = contrastRatio(mixedMuted, background) >= 4.5 ? mixedMuted : text;

  return {
    "--player-ui-text": text,
    "--player-ui-muted": muted,
    "--player-ui-accent": accent,
    "--player-ui-selected": selected,
    "--player-ui-hover": mix(text, background, 0.1),
    "--player-ui-track": mix(text, background, 0.24),
    "--player-ui-border": mix(text, background, 0.36),
  } as CSSProperties;
}
