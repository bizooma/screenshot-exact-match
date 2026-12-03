import { useContext, useEffect, useRef, useState } from "react";
import { Pause, Play, Captions, FileText, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { MediaContext } from "./content-renderer";
import { formatTime } from "@/lib/presenterhq/readiness";
import type { Narration } from "@/lib/presenterhq/studio-schema";

/** Renders nothing unless the chapter has an available narration file. */
export function NarrationPlayer({ narration, onSync, onEvent, autoPlay = false, onEnded, onAvailability }: { narration: Narration | undefined; onEvent?: (name: "narration_started"|"narration_completed")=>void; onSync: (s: { active: boolean; time: number }) => void; autoPlay?: boolean; onEnded?: () => void; onAvailability?: (available: boolean) => void }) {
  const media = useContext(MediaContext);
  const src = narration?.audioAssetId ? media[narration.audioAssetId] : undefined;
  const captions = narration?.captionsAssetId ? media[narration.captionsAssetId] : undefined;
  const audio = useRef<HTMLAudioElement>(null), track = useRef<HTMLTrackElement>(null);
  const [playing, setPlaying] = useState(false), [time, setTime] = useState(0), [duration, setDuration] = useState(0), [rate, setRate] = useState(1);
  const [showCaptions, setShowCaptions] = useState(true), [showTranscript, setShowTranscript] = useState(false), [caption, setCaption] = useState(""), [failed, setFailed] = useState(false);
  const started = useRef(false);
  useEffect(()=>{setFailed(false);},[src]);
  const available = !!src && !failed;
  useEffect(() => { onAvailability?.(available); }, [available, onAvailability]);
  useEffect(() => { if (autoPlay && available && audio.current?.paused) void audio.current.play().catch(() => setPlaying(false)); }, [autoPlay, available]);
  useEffect(() => () => onSync({ active: false, time: 0 }), [onSync]);
  useEffect(() => { const t = track.current?.track; if (!t) return; t.mode = "hidden"; const on = () => { const cue = t.activeCues?.[0]; setCaption(cue && "text" in cue ? String((cue as VTTCue).text) : ""); }; t.addEventListener("cuechange", on); return () => t.removeEventListener("cuechange", on); }, [captions, src]);
  if (!src || failed) return null;
  const sync = !!narration?.syncEnabled && (narration?.cues.length ?? 0) > 0;
  const report = (t: number) => { setTime(t); if (sync) onSync({ active: started.current, time: t }); };
  const toggle = () => { const a = audio.current; if (!a) return; if (a.paused) void a.play().catch(() => setPlaying(false)); else a.pause(); };
  return <div className="narration-player" role="region" aria-label="Chapter narration">
    <audio ref={audio} src={src} preload="metadata" crossOrigin="anonymous" onPlay={() => { started.current = true; setPlaying(true); onEvent?.("narration_started"); report(audio.current?.currentTime ?? 0); }} onPause={() => {setPlaying(false);started.current=false;if(sync)onSync({active:false,time:audio.current?.currentTime??0});}} onEnded={() => { onEvent?.("narration_completed"); onEnded?.(); setPlaying(false); started.current = false; if (sync) onSync({ active: false, time: 0 }); }} onTimeUpdate={e => report(e.currentTarget.currentTime)} onLoadedMetadata={e => setDuration(e.currentTarget.duration || 0)} onError={() => setFailed(true)}>
      {captions && <track ref={track} kind="captions" src={captions} srcLang="en" label="English" default />}
    </audio>
    {showCaptions && caption && <p className="narration-caption" aria-live="polite">{caption}</p>}
    <div className="narration-controls">
      <Button variant="ghost" size="icon" aria-label={playing ? "Pause narration" : "Play narration"} title={playing ? "Pause narration" : "Play narration"} onClick={toggle}>{playing ? <Pause /> : <Play />}</Button>
      <Button variant="ghost" size="icon" aria-label="Restart narration" title="Restart narration" onClick={() => { if (audio.current) audio.current.currentTime = 0; }}><RotateCcw /></Button>
      <span className="narration-time">{formatTime(time)} / {formatTime(duration)}</span>
      <input type="range" aria-label="Narration position" min={0} max={duration || 0} step={0.1} value={time} onChange={e => { if (audio.current) audio.current.currentTime = Number(e.target.value); }} />
      <select aria-label="Playback speed" value={rate} onChange={e => { const r = Number(e.target.value); setRate(r); if (audio.current) audio.current.playbackRate = r; }}>{[0.75, 1, 1.25, 1.5, 2].map(r => <option key={r} value={r}>{r}×</option>)}</select>
      {captions && <Button variant="ghost" size="icon" data-active={showCaptions} aria-pressed={showCaptions} aria-label="Show captions" title="Captions" onClick={() => setShowCaptions(v => !v)}><Captions /></Button>}
      {narration?.transcript.trim() && <Button variant="ghost" size="icon" data-active={showTranscript} aria-pressed={showTranscript} aria-label="Show transcript" title="Transcript" onClick={() => setShowTranscript(v => !v)}><FileText /></Button>}
    </div>
    {showTranscript && narration?.transcript && <div className="narration-transcript" tabIndex={0}>{narration.transcript}</div>}
  </div>;
}
