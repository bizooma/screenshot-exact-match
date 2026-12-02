import { useRef, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { Upload, File, ExternalLink, Trash2, Search } from "lucide-react";
import { useFoundation } from "@/components/app/foundation-context";
import { registerMedia, deleteMediaRecord } from "@/lib/presenterhq/foundation.functions";
import { validateMedia, SUPPORTED_MEDIA } from "@/lib/presenterhq/rules";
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
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false),
    [search, setSearch] = useState(""),
    [deleting, setDeleting] = useState<string | null>(null);
  const register = useServerFn(registerMedia),
    remove = useServerFn(deleteMediaRecord);
  const media = data.media.filter(
    (m) =>
      m.organization_id === organizationId &&
      m.filename.toLowerCase().includes(search.toLowerCase()),
  );
  async function upload(file: File) {
    const validation = validateMedia(file.type, file.size);
    if (validation) {
      toast.error(validation);
      return;
    }
    setBusy(true);
    const path = `${organizationId}/${crypto.randomUUID()}/${file.name.replace(/[^a-zA-Z0-9._-]/g, "_")}`;
    try {
      const result = await supabase.storage
        .from("presenterhq-media")
        .upload(path, file, { contentType: file.type });
      if (result.error) throw result.error;
      try {
        await register({
          data: {
            organization_id: organizationId,
            filename: file.name,
            storage_path: path,
            mime_type: file.type,
            file_size: file.size,
            asset_type: file.type.startsWith("image/")
              ? "image"
              : file.type.startsWith("audio/")
                ? "audio"
                : file.type.startsWith("video/")
                  ? "video"
                  : file.type === "text/vtt"
                    ? "captions"
                    : "document",
          },
        });
      } catch (e) {
        await supabase.storage.from("presenterhq-media").remove([path]);
        throw e;
      }
      await refresh();
      toast.success("Media uploaded privately.");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Unable to upload.");
    } finally {
      setBusy(false);
      if (input.current) input.current.value = "";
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
        <Button disabled={busy} onClick={() => input.current?.click()}>
          <Upload />
          {busy ? "Uploading…" : "Upload media"}
        </Button>
        <input
          type="file"
          className="hidden"
          ref={input}
          accept={SUPPORTED_MEDIA.join(",")}
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) void upload(file);
          }}
        />
      </div>
      <label className="field max-w-sm mb-6">
        <span className="flex items-center gap-2">
          <Search size={14} />
          Search media
        </span>
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search by filename"
        />
      </label>
      {media.length === 0 ? (
        <div
          className="empty-state"
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault();
            const file = e.dataTransfer.files[0];
            if (file) void upload(file);
          }}
        >
          <Upload size={35} />
          <h2>{search ? "No matching media." : "Bring your story’s assets together."}</h2>
          <p>Images, MP3, WAV, M4A, MP4, PDF and WebVTT captions · up to 50 MB per file.</p>
          <Button variant="outline" disabled={busy} onClick={() => input.current?.click()}>
            Choose a file
          </Button>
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
                    {m.asset_type} · {(m.file_size / 1024 / 1024).toFixed(2)} MB · Private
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
    </>
  );
}
