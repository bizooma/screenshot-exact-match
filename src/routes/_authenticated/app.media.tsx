import { useRef, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { Upload, File, ExternalLink, Trash2, Search, Wand2 } from "lucide-react";
import { matchProductionMedia } from "@/lib/presenterhq/media-matching.functions";
import { proposeAssignments, type MatchableAsset, type Proposal } from "@/lib/presenterhq/media-matching";
import { MediaMatchDialog } from "@/components/presentation/media-match-dialog";
import { useFoundation } from "@/components/app/foundation-context";
import { registerMedia, deleteMediaRecord } from "@/lib/presenterhq/foundation.functions";
import { validateMedia, mediaLibraries, SUPPORTED_MEDIA } from "@/lib/presenterhq/rules";
import { supabase } from "@/integrations/supabase/client";
import { pageHead } from "@/lib/presenterhq/seo";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
export const Route = createFileRoute("/_authenticated/app/media")({
  validateSearch: z.object({ q: z.string().optional(), library: z.string().optional() }),
  head: () =>
    pageHead(
      "Media Library",
      "Upload and manage private PresenterHQ images, narration and source documents.",
      "/app/media",
      true,
    ),
  component: Media,
});
function Media() {
  const { data, organizationId, refresh } = useFoundation();
  const { q: search = "", library: libraryFilter = "all" } = Route.useSearch();
  const navigate = Route.useNavigate();
  const libraries = mediaLibraries(organizationId, data.userId, data.roles, data.workspaces, data.editableWorkspaceIds);
  const [chosenLibrary, setChosenLibrary] = useState({ organizationId: "", id: "" });
  const library = chosenLibrary.organizationId === organizationId && libraries.some(l => l.id === chosenLibrary.id)
    ? chosenLibrary.id : libraries[0]?.id ?? "";
  const libraryName = (workspaceId: string | null) => workspaceId
    ? data.workspaces.find(w => w.id === workspaceId && w.organization_id === organizationId)?.name ?? "Workspace"
    : "Organization";
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false),
    [deleting, setDeleting] = useState<string | null>(null),
    [proposals, setProposals] = useState<Proposal[]>([]);
  const match = useServerFn(matchProductionMedia);
  const register = useServerFn(registerMedia),
    remove = useServerFn(deleteMediaRecord);
  const media = data.media.filter(
    (m) =>
      m.organization_id === organizationId &&
      (libraryFilter === "all" || (m.workspace_id ?? "organization") === libraryFilter) &&
      m.filename.toLowerCase().includes(search.toLowerCase()),
  );
  const filterLibraries = [
    ...(libraries.some(l => l.id === "organization") || data.media.some(m => m.organization_id === organizationId && m.workspace_id === null)
      ? [{ id: "organization", name: "Organization" }] : []),
    ...data.workspaces.filter(w => w.organization_id === organizationId &&
      (data.editableWorkspaceIds.includes(w.id) || data.media.some(m => m.organization_id === organizationId && m.workspace_id === w.id)))
      .map(w => ({ id: w.id, name: w.name })),
  ];
  async function findMatches(assets: MatchableAsset[], quiet = false) {
    if (!assets.length) return;
    try {
      const matches = await match({ data: { organizationId, fileNames: assets.map((a) => a.filename) } });
      const found = proposeAssignments(assets, matches).filter((p) => p.candidates.length > 0 || p.incompatible.length > 0);
      if (found.length) setProposals(found);
      else if (!quiet) toast.info("No uploaded filenames match an expected production filename.");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Matching unavailable.");
    }
  }
  async function uploadAll(files: File[]) {
    if (!files.length || !library || busy) return;
    setBusy(true);
    const uploaded: MatchableAsset[] = [];
    try {
      for (const file of files.slice(0, 50)) {
        const asset = await upload(file);
        if (asset) uploaded.push(asset);
      }
      if (files.length > 50) toast.error("Upload up to 50 files at a time.");
      await refresh();
      if (uploaded.length) toast.success(`${uploaded.length} file${uploaded.length === 1 ? "" : "s"} uploaded privately.`);
      await findMatches(uploaded, true);
    } finally {
      setBusy(false);
      if (input.current) input.current.value = "";
    }
  }
  async function upload(file: File): Promise<MatchableAsset | null> {
    const type = file.type || (/\.vtt$/i.test(file.name) ? "text/vtt" : "");
    const validation = validateMedia(type, file.size);
    if (validation) {
      toast.error(`${file.name}: ${validation}`);
      return null;
    }
    const workspace_id = library === "organization" ? null : library;
    const path = `${organizationId}/${workspace_id ? `w/${workspace_id}/` : ""}${crypto.randomUUID()}/${file.name.replace(/[^a-zA-Z0-9._-]/g, "_")}`;
    try {
      const result = await supabase.storage
        .from("presenterhq-media")
        .upload(path, file, { contentType: type });
      if (result.error) throw result.error;
      const asset_type = type.startsWith("image/")
        ? "image"
        : type.startsWith("audio/")
          ? "audio"
          : type.startsWith("video/")
            ? "video"
            : type === "text/vtt"
              ? "captions"
              : "document";
      try {
        const row = await register({
          data: { organization_id: organizationId, workspace_id, filename: file.name, storage_path: path, mime_type: type, file_size: file.size, asset_type },
        });
        if (!row) throw new Error("Upload could not be registered.");
        return { id: row.id, filename: file.name, asset_type };
      } catch (e) {
        await supabase.storage.from("presenterhq-media").remove([path]);
        throw e;
      }
    } catch (e) {
      toast.error(`${file.name}: ${e instanceof Error ? e.message : "Unable to upload."}`);
      return null;
    }
  }
  return (
    <>
      <div className="app-title">
        <div>
          <h1>Media Library</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            Your images, voice and source material. Always private.
          </p>
        </div>
        {library ? <div className="flex flex-wrap items-end gap-3">
          <label className="field min-w-0">Library
            <select value={library} disabled={busy} onChange={e => setChosenLibrary({ organizationId, id: e.target.value })}>
              {libraries.map(l => <option key={l.id} value={l.id}>{l.name}</option>)}
            </select>
          </label>
        <Button disabled={busy} onClick={() => input.current?.click()}>
          <Upload />
          {busy ? "Uploading…" : "Upload media"}
        </Button>
        </div> : <p className="text-sm text-muted-foreground">You do not have an editable media library. Ask an organization administrator for workspace editing access.</p>}
        <Button
          variant="outline"
          disabled={busy || media.length === 0}
          onClick={() => void findMatches(media.slice(0, 200).map((m) => ({ id: m.id, filename: m.filename, asset_type: m.asset_type })))}
        >
          <Wand2 />
          Match to placeholders
        </Button>
        {library && <input
          type="file"
          className="hidden"
          ref={input}
          multiple
          aria-label="Upload media files"
          accept={[...SUPPORTED_MEDIA, ".vtt"].join(",")}
          onChange={(e) => void uploadAll(Array.from(e.target.files ?? []))}
        />}
      </div>
      <div className="flex flex-wrap gap-4 items-end mb-6">
      <label className="field max-w-sm mb-6">
        <span className="flex items-center gap-2">
          <Search size={14} />
          Search media
        </span>
        <input
          value={search}
          onChange={(e) => void navigate({ search: prev => ({ ...prev, q: e.target.value || undefined }), replace: true })}
          placeholder="Search by filename"
        />
      </label>
      <label className="field max-w-sm mb-6">Filter by library
        <select value={libraryFilter} onChange={e => void navigate({ search: prev => ({ ...prev, library: e.target.value === "all" ? undefined : e.target.value }), replace: true })}>
          <option value="all">All libraries</option>
          {filterLibraries.map(l => <option key={l.id} value={l.id}>{l.name}</option>)}
        </select>
      </label>
      </div>
      {media.length === 0 ? (
        <div
          className="empty-state"
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault();
            void uploadAll(Array.from(e.dataTransfer.files));
          }}
        >
          <Upload size={35} />
          <h2>{search ? "No matching media." : "Bring your story’s assets together."}</h2>
          <p>Images, MP3, WAV, M4A, MP4, PDF and WebVTT captions · up to 50 MB per file.</p>
          {library && <Button variant="outline" disabled={busy} onClick={() => input.current?.click()}>
            Choose a file
          </Button>}
        </div>
      ) : (
        <div className="record-list">
          {media.map((m) => (
            <article className="record" key={m.id}>
              <div className="flex gap-4 items-center">
                <File className="text-muted-foreground" />
                <div>
                  <h3 className="break-all">{m.filename}</h3>
                  <p>
                    {m.asset_type} · {(m.file_size / 1024 / 1024).toFixed(2)} MB · {libraryName(m.workspace_id)} · Private
                  </p>
                </div>
              </div>
              <div className="flex gap-2">
                <Button
                  variant="outline"
                  size="icon"
                  title="Open private media"
                  aria-label={`Open ${m.filename}`}
                  onClick={async () => {
                    const { data, error } = await supabase.storage
                      .from("presenterhq-media")
                      .createSignedUrl(m.storage_path, 60);
                    if (error) {
                      toast.error(error.message);
                      return;
                    }
                    if (data?.signedUrl)
                      window.open(data.signedUrl, "_blank", "noopener,noreferrer");
                  }}
                >
                  <ExternalLink />
                </Button>
                <Button
                  variant="outline"
                  size="icon"
                  title="Delete media"
                  aria-label={`Delete ${m.filename}`}
                  onClick={() => setDeleting(m.id)}
                >
                  <Trash2 />
                </Button>
              </div>
            </article>
          ))}
        </div>
      )}
      <Dialog
        open={!!deleting}
        onOpenChange={(v) => {
          if (!v) setDeleting(null);
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete this media?</DialogTitle>
            <DialogDescription>This private asset will be permanently removed.</DialogDescription>
          </DialogHeader>
          <Button
            variant="destructive"
            disabled={busy}
            onClick={async () => {
              const asset = data.media.find((m) => m.id === deleting);
              if (!asset) return;
              setBusy(true);
              try {
                const result = await supabase.storage
                  .from("presenterhq-media")
                  .remove([asset.storage_path]);
                if (result.error) throw result.error;
                await remove({ data: asset.id });
                await refresh();
                setDeleting(null);
                toast.success("Media deleted.");
              } catch (e) {
                toast.error(e instanceof Error ? e.message : "Unable to delete.");
              } finally {
                setBusy(false);
              }
            }}
          >
            Delete media
          </Button>
        </DialogContent>
      </Dialog>
      <MediaMatchDialog proposals={proposals} onClose={() => setProposals([])} />
    </>
  );
}
