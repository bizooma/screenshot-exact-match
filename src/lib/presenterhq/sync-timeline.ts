import type { ContentBlock, NarrationCue } from "./studio-schema";

/** Scene shown at a playback time: the scene holding the block of the latest cue at or before that time, else the hero. Same rule the player uses. */
export function activeSceneAt(cues: Pick<NarrationCue, "time" | "blockId">[], scenes: ContentBlock[][], time: number) {
  const cue = [...cues].filter(c => c.time <= time).sort((a, b) => b.time - a.time)[0];
  if (!cue) return 0;
  const index = scenes.findIndex(s => s.some(b => b.id === cue.blockId));
  return index >= 0 ? index : 0;
}
