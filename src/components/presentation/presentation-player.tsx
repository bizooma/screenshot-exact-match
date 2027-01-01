import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, Maximize, Minimize, PanelLeftClose, PanelLeftOpen, X, Presentation, Compass, ChevronDown, ChevronUp, Eye, EyeOff, Clapperboard, DoorOpen, Printer, SkipForward } from "lucide-react";
import { Link } from "@tanstack/react-router";
import { afterNarration, hasNarrationAudio, interactionRecent, presentationHasNarration, WATCH_COUNTDOWN_SECONDS } from "@/lib/presenterhq/watch-mode";
import { welcomeEnabled, initiativeChapterIndex, type WelcomeAction } from "@/lib/presenterhq/welcome";
import { WelcomeScreen } from "./welcome-screen";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { ChapterCanvas, MediaContext, NarrationSyncContext, AssetImage, ProductionPlaceholderContext, UnfinishedMediaContext, presentationStyle } from "./content-renderer";
import { NarrationPlayer } from "./narration-player";
import { usePresentationMedia } from "./use-presentation-media";
import type { Branding, PresentationDocument } from "@/lib/presenterhq/studio-schema";
import { z } from "zod";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { supabase } from "@/integrations/supabase/client";
import { viewerInteractionAccess, saveScenario, listScenarios, submitDecision, submitFeedback, listOwnFeedback, recordEngagement, engagementEventSchema, listOwnDecisions, submitBlockComment, listOwnBlockComments } from "@/lib/presenterhq/interactions.functions";
import { getProductionMetadata } from "@/lib/presenterhq/portable.functions";
import { playerChromeStyle } from "@/lib/presenterhq/player-ui";
import { ScopedFeedback } from "./scoped-feedback";
import { InteractionContext, type InteractionServices } from "./interactive-blocks";
import { CinematicScene } from "./cinematic-scene";
import { chapterScenes } from "@/lib/presenterhq/present-scenes";
import { blockCommentIndex, blockCommentSummary, blockCommentsEnabled, blockCommentsVisible, commentableBlock } from "@/lib/presenterhq/block-comments";
import { BlockCommentButton, BlockCommentDialog } from "./block-comments";
import type { ContentBlock } from "@/lib/presenterhq/studio-schema";

export function PresentationPlayer({ document: doc, id = "", revisionId, preview = false, publicView = false, compact = false, organizationBranding = {}, mediaUrls = {}, onExit }: { document: PresentationDocument; id?: string; revisionId?: string; preview?: boolean; publicView?: boolean; compact?: boolean; organizationBranding?: Branding; mediaUrls?: Record<string, string>; onExit?: () => void }) {
  const accessFn = useServerFn(viewerInteractionAccess), scenarioFn = useServerFn(saveScenario), listFn = useServerFn(listScenarios), decisionFn = useServerFn(submitDecision), feedbackFn = useServerFn(submitFeedback), ownFeedbackFn = useServerFn(listOwnFeedback), eventFn = useServerFn(recordEngagement), decisionsFn = useServerFn(listOwnDecisions);
  const productionFn = useServerFn(getProductionMetadata), blockCommentFn = useServerFn(submitBlockComment), ownBlockCommentsFn = useServerFn(listOwnBlockComments);
  const { data: access } = useQuery({ queryKey: ["viewer-interaction-access", id], enabled: !!id && !preview && !compact, queryFn: async () => { const { data } = await supabase.auth.getSession(); return data.session ? accessFn({ data: id }) : { authorized: false, canApprove: false }; }, staleTime: 30000 });
  const production = useQuery({ queryKey: ["production-metadata", id], enabled: preview && !!id, queryFn: () => productionFn({ data: id }), staleTime: 15000 });
  const [tracking, setTracking] = useState(false), [completed, setCompleted] = useState<string[]>([]);
  const eventQueue = useRef<Promise<unknown>>(Promise.resolve()); const sessionId = useRef(""), started = useRef(false), engaged = useRef(0), lastEvent = useRef<Record<string, number>>({});

  function track(name: string, blockId?: string, chapterId?: string, engagedMs?: number) {
    if (!tracking || !id || !revisionId || preview || compact || !access?.authorized) return;
    if (!sessionId.current) sessionId.current = crypto.randomUUID();
    const key = `${name}-${blockId ?? chapterId ?? ""}`; const now = Date.now();
    if (now - (lastEvent.current[key] ?? 0) < 1000) return;
    lastEvent.current[key] = now;
    const parsed = engagementEventSchema.safeParse({ eventId: crypto.randomUUID(), presentationId: id, revisionId, sessionId: sessionId.current, name, ...(chapterId ? { chapterId } : {}), ...(blockId ? { blockId } : {}), ...(engagedMs !== undefined ? { engagedMs } : {}) });
    if (parsed.success) { const pending = eventQueue.current.catch(() => {}).then(() => eventFn({ data: parsed.data })); eventQueue.current = pending; return pending; }
    return Promise.resolve();
  }

  const interactions: InteractionServices = {
    authorized: access?.authorized ?? false,
    canApprove: access?.canApprove ?? false,
    event: (name, blockId) => { void track(name, blockId)?.catch(() => {}); },
    save: async (blockId, kind, payload) => {
      if (!revisionId || !access?.authorized) throw new Error("Authorized published viewer access is required.");
      if (kind === "scenario") { await scenarioFn({ data: { presentationId: id, revisionId, blockId, name: String(payload["name"] ?? ""), values: payload["values"] as Record<string, number> } }); void track("calculator_scenario_saved", blockId)?.catch(() => {}); }
      else if (kind === "decision" || kind === "approval") { await decisionFn({ data: { presentationId: id, revisionId, blockId, initiativeKey: String(payload["initiativeKey"]), decision: z.enum(["prioritize", "explore", "defer", "decline", "needs_discussion", "approved"]).parse(payload["decision"]) } }); void track("initiative_decision_submitted", blockId)?.catch(() => {}); }
      else { await feedbackFn({ data: { presentationId: id, revisionId, ...(blockId ? { blockId } : {}), ...(typeof payload["chapterId"] === "string" ? { chapterId: payload["chapterId"] } : {}), ...(typeof payload["initiativeKey"] === "string" ? { initiativeKey: payload["initiativeKey"] } : {}), text: String(payload["text"]), kind: z.enum(["general", "chapter", "clarification", "initiative"]).parse(payload["kind"] ?? "general") } }); void track("feedback_submitted", blockId || undefined)?.catch(() => {}); }
    },
    list: async (blockId, kind) => revisionId ? (kind === "decision" ? decisionsFn({ data: { presentationId: id, revisionId, blockId } }) : kind === "scenario" ? listFn({ data: { presentationId: id, revisionId, blockId } }) : ownFeedbackFn({ data: { presentationId: id, revisionId, ...(blockId ? { blockId } : {}) } })) : [],
  };

  const [index, setIndex] = useState(0), [sidebar, setSidebar] = useState(true), [mode, setMode] = useState<"explore" | "present" | "watch">("explore"), [fullscreen, setFullscreen] = useState(false);
  const [sceneIndex, setSceneIndex] = useState(0);
  const [showChapterDescriptions, setShowChapterDescriptions] = useState(false), [showUnfinished, setShowUnfinished] = useState(false);
  const root = useRef<HTMLDivElement>(null), main = useRef<HTMLElement>(null);
  const [showWelcome, setShowWelcome] = useState(() => !compact && welcomeEnabled(doc));
  const [watchStarted, setWatchStarted] = useState(false), [autoAdvance, setAutoAdvance] = useState(true), [countdown, setCountdown] = useState<number | null>(null), [hold, setHold] = useState<null | "manual" | "interacting" | "finished">(null), [audioAvailable, setAudioAvailable] = useState(false);
  const lastInteraction = useRef(0);
  const commentView = { authorized: !!id && !!revisionId && (access?.authorized ?? false), publicView, preview, compact, enabled: blockCommentsEnabled(doc) };
  // Loaded once per presentation view and reused for every block's count.
  const ownComments = useQuery({ queryKey: ["own-block-comments", id], enabled: blockCommentsVisible({ ...commentView, mode: "explore" }), queryFn: () => ownBlockCommentsFn({ data: { presentationId: id } }), staleTime: 60000 });
  const commentIndex = useMemo(() => blockCommentIndex(ownComments.data ?? []), [ownComments.data]);
  const [commentBlock, setCommentBlock] = useState<ContentBlock | null>(null);
  const showComments = blockCommentsVisible({ ...commentView, mode });
  async function sendBlockComment(blockId: string, text: string) {
    if (!revisionId) throw new Error("Authorized published viewer access is required.");
    await blockCommentFn({ data: { presentationId: id, revisionId, blockId, text } });
    await ownComments.refetch();
    void track("feedback_submitted", blockId)?.catch(() => {});
  }
  const canWatch = !compact && presentationHasNarration(doc);
  const watching = mode === "watch" && watchStarted;
  const chapters = doc.chapters.filter(c => !c.hidden); const chapter = chapters[Math.min(index, chapters.length - 1)]; const brand = { ...organizationBranding, ...doc.branding, ...chapter?.branding };
  const scenes = chapter ? chapterScenes(chapter, brand) : [[]];
  const currentScene = Math.min(sceneIndex, scenes.length - 1);
  function advance(direction: number) {
    if (mode === "present" && currentScene + direction >= 0 && currentScene + direction < scenes.length) setSceneIndex(currentScene + direction);
    else { setIndex(i => Math.max(0, Math.min(chapters.length - 1, i + direction))); setSceneIndex(mode === "present" && direction < 0 ? 100 : 0); }
  }

  useEffect(() => {
    engaged.current = 0;
    if (tracking && access?.authorized) { if (!started.current) { void track("presentation_opened")?.catch(() => {}); started.current = true; } void track("chapter_opened", undefined, chapter?.id)?.catch(() => {}); }
    const timer = setInterval(() => { if (tracking && document.visibilityState === "visible") engaged.current += 1000; }, 1000);
    return () => clearInterval(timer);
  }, [chapter?.id, tracking, access?.authorized]);

  const [sync, setSync] = useState({ active: false, time: 0 }); const onSync = useCallback((s: { active: boolean; time: number }) => setSync(s), []);
  const lastCue = useRef("");
  useEffect(() => { setSync({ active: false, time: 0 }); lastCue.current = ""; }, [chapter?.id]);
  useEffect(() => {
    if (mode === "explore" || !sync.active || !chapter?.narration.syncEnabled) { lastCue.current = ""; return; }
    const cue = [...chapter.narration.cues].filter(c => c.time <= sync.time).sort((a, b) => b.time - a.time)[0];
    if (!cue || lastCue.current === cue.id) return;
    lastCue.current = cue.id;
    const target = scenes.findIndex(blocks => blocks.some(b => b.id === cue.blockId));
    if (target >= 0) setSceneIndex(target);
  }, [mode, sync.active, sync.time, chapter, scenes]);
  useEffect(() => { setCountdown(null); setHold(null); setAudioAvailable(false); }, [chapter?.id]);
  useEffect(() => {
    if (countdown === null) return;
    if (countdown <= 0) { setCountdown(null); setIndex(i => Math.min(chapters.length - 1, i + 1)); setSceneIndex(0); return; }
    const timer = setTimeout(() => setCountdown(c => c === null ? null : c - 1), 1000);
    return () => clearTimeout(timer);
  }, [countdown, chapters.length]);
  function noteInteraction() { if (mode !== "watch") return; lastInteraction.current = Date.now(); if (countdown !== null) { setCountdown(null); setHold("interacting"); } }
  function narrationEnded() {
    if (!watching) return;
    const decision = afterNarration({ autoAdvance, interacting: interactionRecent(lastInteraction.current, Date.now()), isLast: index >= chapters.length - 1 });
    if (decision.kind === "countdown") setCountdown(WATCH_COUNTDOWN_SECONDS); else setHold(decision.reason);
  }
  function goNextChapter() { setCountdown(null); setHold(null); setIndex(i => Math.min(chapters.length - 1, i + 1)); setSceneIndex(0); }
  function chooseMode(next: "explore" | "present" | "watch") { setMode(next); setCountdown(null); setHold(null); if (next === "explore") setSidebar(true); else { setSidebar(false); setSceneIndex(0); } if (next !== "watch") setWatchStarted(false); }
  function welcomeAction(action: WelcomeAction) {
    setShowWelcome(false);
    if (action === "watch") { chooseMode("watch"); setWatchStarted(true); }
    else if (action === "initiatives") { chooseMode("explore"); setIndex(Math.max(0, initiativeChapterIndex(doc))); }
    else chooseMode(action);
  }
  const onAvailability = useCallback((v: boolean) => setAudioAvailable(v), []);
  const chapterNarrated = hasNarrationAudio(chapter);
  const useScenes = mode === "present" || (mode === "watch" && !!chapter?.narration.syncEnabled && chapter.narration.cues.length > 0);
  const media = usePresentationMedia({ id, value: { chapter, branding: brand }, draft: preview, publicView, ...(revisionId ? { revisionId } : {}) });
  useEffect(() => { main.current?.scrollTo({ top: 0, behavior: "instant" }); }, [index, currentScene, mode]);
  useEffect(() => {
    const listener = (event: KeyboardEvent) => {
      const target = event.target;
      if (target instanceof HTMLElement && (target.matches("input,textarea,select,button,video") || target.isContentEditable)) return;
      if (!root.current?.contains(document.activeElement) && compact) return;
      if (event.key === "ArrowRight" || event.key === "PageDown") { event.preventDefault(); advance(1); }
      else if (event.key === "ArrowLeft" || event.key === "PageUp") { event.preventDefault(); advance(-1); }
      else if (event.key === "Home") { event.preventDefault(); setIndex(0); setSceneIndex(0); }
      else if (event.key === "End") { event.preventDefault(); setIndex(chapters.length - 1); setSceneIndex(0); }
    };
    window.addEventListener("keydown", listener); return () => window.removeEventListener("keydown", listener);
  }, [chapters.length, compact, mode, currentScene, scenes.length]);
  useEffect(() => { const listener = () => setFullscreen(!!window.document.fullscreenElement); window.document.addEventListener("fullscreenchange", listener); return () => window.document.removeEventListener("fullscreenchange", listener); }, []);

  async function toggleFullscreen() {
    try { if (window.document.fullscreenElement) await window.document.exitFullscreen(); else if (root.current?.requestFullscreen) await root.current.requestFullscreen(); else toast.error("Full-screen viewing is not supported by this browser."); }
    catch { toast.error("Your browser could not enter full screen."); }
  }

  const requiredBlockIds = new Set(production.data?.usages.flatMap(usage => usage.blockId && production.data.media.some(item => item.key === usage.mediaKey && item.required) ? [usage.blockId] : []) ?? []);
  const productionPlaceholders = Object.fromEntries(production.data?.usages.flatMap(usage => usage.blockId && !usage.assetId ? [[usage.blockId, production.data.media.find(item => item.key === usage.mediaKey)?.description ?? usage.mediaKey]] : []) ?? []);

  return <InteractionContext value={interactions}><ProductionPlaceholderContext value={productionPlaceholders}><UnfinishedMediaContext value={{ hideOptional: preview && !showUnfinished, requiredBlockIds }}><MediaContext value={{ ...media.data, ...mediaUrls }}><div ref={root} className={`presentation-surface player ${compact ? "player-compact" : ""} ${mode !== "explore" ? "presentation-mode" : ""} ${mode === "watch" ? "watch-mode" : ""}`} data-theme={brand.theme ?? "light"} style={{ ...presentationStyle(brand), ...playerChromeStyle(brand) }}>
    <header className="player-header">
      <div className="player-identity">{brand.logoAssetId && <AssetImage assetId={brand.logoAssetId} alt={`${doc.title} logo`} />}<div><strong>{doc.title}</strong><span>{preview ? "Draft preview" : compact ? "Fictional demonstration" : "Published presentation"}</span></div></div>
      <div className="player-controls">
        <div className="player-modes" role="group" aria-label="Viewing mode">
          <Button variant="ghost" size="sm" aria-label="Explore" title="Explore" data-active={mode === "explore"} aria-pressed={mode === "explore"} onClick={() => chooseMode("explore")}><Compass /><span>Explore</span></Button>
          <Button variant="ghost" size="sm" aria-label="Present" title="Present" data-active={mode === "present"} aria-pressed={mode === "present"} onClick={() => chooseMode("present")}><Presentation /><span>Present</span></Button>
          {canWatch && <Button variant="ghost" size="sm" aria-label="Watch" title="Watch with narration" data-active={mode === "watch"} aria-pressed={mode === "watch"} onClick={() => chooseMode("watch")}><Clapperboard /><span>Watch</span></Button>}
        </div>
        {preview && <Button className="player-preview-toggle" variant="ghost" size="sm" data-active={showUnfinished} aria-pressed={showUnfinished} onClick={() => setShowUnfinished(value => !value)}>{showUnfinished ? <EyeOff /> : <Eye />}<span>{showUnfinished ? "Hide unfinished assets" : "Show unfinished assets"}</span></Button>}
        {!compact && welcomeEnabled(doc) && <Button variant="ghost" size="icon" title="Welcome screen" aria-label="Show welcome screen" onClick={() => setShowWelcome(true)}><DoorOpen /></Button>}
        {!compact && !publicView && id && <Button asChild variant="ghost" size="icon" title="Printable version"><Link to="/print/$presentationId" params={{ presentationId: id }} search={preview ? { source: "draft" } : revisionId ? { source: "published", revision: revisionId } : { source: "published" }} target="_blank" aria-label="Printable version"><Printer /></Link></Button>}
        <Button variant="ghost" size="icon" title={sidebar ? "Hide chapters" : "Show chapters"} aria-label={sidebar ? "Hide chapters" : "Show chapters"} onClick={() => setSidebar(!sidebar)}>{sidebar ? <PanelLeftClose /> : <PanelLeftOpen />}</Button>
        <Button variant="ghost" size="icon" title="Full screen" aria-label={compact ? "Fullscreen demo" : "Full screen presentation"} onClick={() => void toggleFullscreen()}>{fullscreen ? <Minimize /> : <Maximize />}</Button>
        {onExit && <Button variant="ghost" size="icon" aria-label="Exit presentation" title="Exit presentation" onClick={onExit}><X /></Button>}
      </div>
    </header>
    <div className="player-body" data-sidebar={sidebar}>
      <aside className="player-outline" aria-label="Presentation chapters" hidden={!sidebar}>
        <div className="player-outline-label">The chapters <span>{chapters.length.toString().padStart(2, "0")}</span></div>
        {mode === "explore" && <Button className="player-summary-toggle" variant="ghost" size="sm" aria-pressed={showChapterDescriptions} onClick={() => setShowChapterDescriptions(value => !value)}>{showChapterDescriptions ? <ChevronUp /> : <ChevronDown />}{showChapterDescriptions ? "Hide chapter descriptions" : "Show chapter descriptions"}</Button>}
        {chapters.map((c, i) => <Button key={c.id} variant="ghost" className="player-chapter" data-active={i === index} aria-current={i === index ? "step" : undefined} onClick={() => { setIndex(i); if (window.innerWidth < 700) setSidebar(false); }}><span>{(i + 1).toString().padStart(2, "0")}</span><div><strong>{c.title}</strong>{mode === "explore" && showChapterDescriptions && c.summary && <p>{c.summary}</p>}</div></Button>)}
      </aside>
      <main className="player-main" ref={main} aria-live="polite" tabIndex={-1} onPointerDownCapture={noteInteraction} onKeyDownCapture={noteInteraction} onInputCapture={noteInteraction}>{chapter ? <NarrationSyncContext value={{ ...sync, cues: chapter.narration?.syncEnabled ? chapter.narration.cues : [] }}>{!useScenes ? <ChapterCanvas key={chapter.id} chapter={chapter} branding={brand} {...(showComments ? { blockTools: (block: ContentBlock) => commentableBlock(block.type) ? <BlockCommentButton block={block} summary={blockCommentSummary(commentIndex.get(block.id))} onOpen={() => setCommentBlock(block)} /> : null } : {})} /> : <div className="cinematic-stage" key={chapter.id}>{scenes.map((blocks, i) => <div className="cinematic-scene-slot" key={i} hidden={i !== currentScene}><CinematicScene chapter={chapter} branding={brand} blocks={blocks} hero={i === 0} /></div>)}</div>}</NarrationSyncContext> : <div className="empty-state"><Presentation /><h2>No visible chapters yet.</h2></div>}{media.isError && <p role="alert" className="text-destructive p-4">Some media could not be loaded. <Button variant="outline" size="sm" onClick={() => void media.refetch()}>Retry media</Button></p>}</main>
    </div>
    {mode === "watch" && !watchStarted && <div className="watch-start" role="dialog" aria-label="Start watching"><div><Clapperboard /><h2>Watch with narration</h2><p>Narration plays chapter by chapter and follows the creator's visual cues. Pause, seek or navigate at any time; chapters without narration wait for you.</p><label className="property-toggle"><input type="checkbox" checked={autoAdvance} onChange={e => setAutoAdvance(e.target.checked)} />Continue to the next chapter automatically</label><div className="flex flex-wrap gap-2"><Button onClick={() => setWatchStarted(true)}><Clapperboard />Start watching</Button><Button variant="ghost" onClick={() => chooseMode("present")}>Present instead</Button></div></div></div>}
    {watching && chapter && (!chapterNarrated || (media.isSuccess && !audioAvailable)) && <div className="watch-notice" role="status"><span>This chapter has no narration. Take your time, then continue when you are ready.</span>{index < chapters.length - 1 && <Button size="sm" onClick={goNextChapter}><SkipForward />Continue</Button>}</div>}
    {watching && countdown !== null && <div className="watch-notice" role="status" aria-live="polite"><span>Next chapter in {countdown}…</span><Button size="sm" variant="outline" onClick={() => { setCountdown(null); setHold("manual"); }}>Stay on this chapter</Button><Button size="sm" onClick={goNextChapter}><SkipForward />Continue now</Button></div>}
    {watching && countdown === null && hold && <div className="watch-notice" role="status"><span>{hold === "finished" ? "You have reached the end of the presentation." : hold === "interacting" ? "Paused automatic progression while you explore this chapter." : "Narration finished for this chapter."}</span>{hold !== "finished" && <Button size="sm" onClick={goNextChapter}><SkipForward />Next chapter</Button>}</div>}
    {chapter && <NarrationPlayer key={chapter.id} narration={chapter.narration} autoPlay={watching} onEnded={narrationEnded} onAvailability={onAvailability} onSync={onSync} onEvent={name => { void track(name, undefined, chapter.id)?.catch(() => {}); }} />}
    {!preview && !compact && access?.authorized && <div className="player-engagement"><label className="property-toggle"><input type="checkbox" checked={tracking} onChange={e => { setTracking(e.target.checked); if (e.target.checked) { setCompleted([]); engaged.current = 0; } }} />Share viewing activity with the presentation creator</label>{chapter && <Button variant="outline" size="sm" disabled={completed.includes(chapter.id)} onClick={async () => { if (engaged.current < 10000 && tracking) { toast.error("Review this chapter for at least ten seconds before marking it complete."); return; } try { await track("chapter_completed", undefined, chapter.id, Math.min(3600000, engaged.current)); if (chapters.every(c => c.id === chapter.id || completed.includes(c.id))) await track("presentation_completed"); setCompleted(x => [...x, chapter.id]); } catch { toast.error("Completion could not be recorded. Please try again."); } }}>Mark chapter complete</Button>}{chapters.some(c => c.blocks.some(b => b.type === "feedback")) && <ScopedFeedback chapters={chapters} chapterId={chapter?.id ?? ""} />}</div>}
    <footer className="player-footer">
      <div className="player-progress-label"><strong>{String(index + 1).padStart(2, "0")}</strong><span> / {String(chapters.length).padStart(2, "0")}</span><span className="player-current-title">{chapter?.title}</span></div>
      <progress value={chapters.length ? index + 1 : 0} max={chapters.length || 1} aria-label={`Chapter ${chapters.length ? index + 1 : 0} of ${chapters.length}`} />
      {mode === "watch" && <label className="property-toggle watch-auto-toggle"><input type="checkbox" checked={autoAdvance} onChange={e => { setAutoAdvance(e.target.checked); if (!e.target.checked && countdown !== null) { setCountdown(null); setHold("manual"); } }} />Auto-advance chapters</label>}
      {useScenes && chapter && <label className="scene-position">Scene<select aria-label="Presentation scene" value={currentScene} onChange={e => setSceneIndex(Number(e.target.value))}>{scenes.map((_, i) => <option key={i} value={i}>{i + 1} / {scenes.length}{i === 0 ? " · Hero" : ""}</option>)}</select></label>}
      <div className="player-navigation" role="group" aria-label={mode === "present" ? "Scene navigation" : "Chapter navigation"}><Button variant="ghost" size="icon" aria-label={mode === "present" ? "Previous scene" : compact ? "Previous demo chapter" : "Previous chapter"} title={mode === "present" ? "Previous scene" : "Previous chapter"} disabled={index === 0 && (mode === "explore" || currentScene === 0)} onClick={() => advance(-1)}><ArrowLeft /></Button><Button variant="ghost" size="icon" aria-label={mode === "present" ? "Next scene" : compact ? "Next demo chapter" : "Next chapter"} title={mode === "present" ? "Next scene" : "Next chapter"} disabled={index >= chapters.length - 1 && (mode === "explore" || currentScene >= scenes.length - 1)} onClick={() => advance(1)}><ArrowRight /></Button></div>
    </footer>
    {showComments && revisionId && <BlockCommentDialog block={commentBlock} comments={commentBlock ? commentIndex.get(commentBlock.id) ?? [] : []} currentRevisionId={revisionId} onSubmit={sendBlockComment} onClose={() => setCommentBlock(null)} />}
    {showWelcome && <WelcomeScreen document={doc} branding={brand} id={id} preview={preview} publicView={publicView} {...(revisionId ? { revisionId } : {})} onAction={welcomeAction} onClose={() => setShowWelcome(false)} />}
  </div></MediaContext></UnfinishedMediaContext></ProductionPlaceholderContext></InteractionContext>;
}
