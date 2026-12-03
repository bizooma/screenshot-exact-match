import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useSuspenseQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Printer } from "lucide-react";
import { Button } from "@/components/ui/button";
import { getPrivateMediaUrls } from "@/lib/presenterhq/studio.functions";
import { privatePlayerQuery, studioQuery } from "@/lib/presenterhq/studio-queries";
import { collectAssetIds } from "@/lib/presenterhq/studio-schema";
import { printableChapters } from "@/lib/presenterhq/print-export";
import { PrintDocument } from "@/components/presentation/print-document";
import { pageHead } from "@/lib/presenterhq/seo";

type Search = { source: "draft" | "published"; revision?: string };
export const Route = createFileRoute("/_authenticated/print/$presentationId")({
  validateSearch: (s: Record<string, unknown>): Search => { const revision = typeof s["revision"] === "string" && /^[0-9a-f-]{36}$/i.test(s["revision"]) ? s["revision"] : undefined; return { source: s["source"] === "draft" ? "draft" : "published", ...(revision ? { revision } : {}) }; },
  head: () => pageHead("Printable Presentation", "Print or save an authorized PresenterHQ presentation as PDF.", "/print", true),
  component: PrintPage,
  errorComponent: () => <div className="empty-state"><h2>This presentation is not available to print.</h2><p>You need creator or authorized viewer access.</p></div>,
});
function PrintPage() { const { source } = Route.useSearch(); return source === "draft" ? <DraftPrint /> : <PublishedPrint />; }
function DraftPrint() { const { presentationId } = Route.useParams(); const { data } = useSuspenseQuery(studioQuery(presentationId)); return <PrintShell id={data.id} document={data.document} branding={{ ...data.organizationBranding, ...data.document.branding }} draft label="Draft" />; }
function PublishedPrint() { const { presentationId } = Route.useParams(); const { revision } = Route.useSearch(); const { data } = useSuspenseQuery(privatePlayerQuery(presentationId, revision)); return <PrintShell id={data.id} document={data.document} branding={data.document.branding} revisionId={data.revisionId} draft={false} label={`Revision ${data.revisionNumber}`} />; }
function PrintShell({ id, document, branding, draft, revisionId, label }: { id: string; document: Parameters<typeof PrintDocument>[0]["document"]; branding: Parameters<typeof PrintDocument>[0]["branding"]; draft: boolean; revisionId?: string; label: string }) {
  const fn = useServerFn(getPrivateMediaUrls);
  const ids = collectAssetIds({ chapters: printableChapters(document).map(c => ({ ...c, narration: null })), coverAssetId: document.coverAssetId, branding }).sort();
  const media = useQuery({ queryKey: ["print-media", id, draft, revisionId ?? "current", ids], queryFn: async () => { const out: Record<string, string> = {}; for (let i = 0; i < ids.length; i += 100) Object.assign(out, await fn({ data: { presentationId: id, assetIds: ids.slice(i, i + 100), draft, ...(revisionId ? { revisionId } : {}) } })); return out; }, enabled: ids.length > 0 });
  return <div className="print-page"><div className="print-toolbar"><div><strong>Printable version</strong><span>{label} · Interactive elements appear as static summaries with original assumptions. Private scripts, notes, feedback and approvals are excluded.</span></div><Button disabled={ids.length > 0 && media.isLoading} onClick={() => window.print()}><Printer />{media.isLoading ? "Loading images…" : "Print or save as PDF"}</Button></div><PrintDocument document={document} branding={branding} media={media.data ?? {}} /></div>;
}
