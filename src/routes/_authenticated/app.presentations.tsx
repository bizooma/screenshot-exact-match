import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { Presentation, Search, Pencil, Trash2, Copy, LockKeyhole } from "lucide-react";
import { useFoundation, type Foundation } from "@/components/app/foundation-context";
import { CreateDialog } from "@/components/app/create-dialog";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import {
  duplicatePresentation,
  updatePresentation,
  deletePresentation,
} from "@/lib/presenterhq/foundation.functions";
import { pageHead } from "@/lib/presenterhq/seo";
type Draft = Foundation["presentations"][number];
export const Route = createFileRoute("/_authenticated/app/presentations")({
  head: () =>
    pageHead(
      "Presentations",
      "Create and manage your private PresenterHQ presentation drafts.",
      "/app/presentations",
      true,
    ),
  component: Presentations,
});
function Presentations() {
  const { data, organizationId, refresh } = useFoundation();
  const [search, setSearch] = useState(""),
    [selected, setSelected] = useState<Draft | null>(null),
    [deleting, setDeleting] = useState<Draft | null>(null),
    [busy, setBusy] = useState(false);
  const saveFn = useServerFn(updatePresentation),
    deleteFn = useServerFn(deletePresentation),
    createFn = useServerFn(duplicatePresentation);
  const records = data.presentations.filter(
    (p) =>
      p.organization_id === organizationId && p.title.toLowerCase().includes(search.toLowerCase()),
  );
  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!selected) return;
    setBusy(true);
    try {
      const status = selected.status;
      if (status !== "draft" && status !== "in_review" && status !== "archived")
        throw new Error("Invalid status");
      await saveFn({
        data: {
          id: selected.id,
          title: selected.title,
          subtitle: selected.subtitle,
          description: selected.description,
          status,
          updated_at: selected.updated_at,
        },
      });
      await refresh();
      setSelected(null);
      toast.success("Draft saved.");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Unable to save.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <div className="app-title">
        <div>
          <h1>Presentations</h1>
          <p className="mt-2 text-sm text-muted-foreground">Your stories, safely in progress.</p>
        </div>
        <CreateDialog kind="presentation" />
      </div>
      <label className="field max-w-sm mb-6">
        <span className="flex gap-2 items-center">
          <Search size={14} />
          Search presentations
        </span>
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search by title"
        />
      </label>
      {records.length === 0 ? (
        <div className="empty-state">
          <Presentation size={35} />
          <h2>{search ? "No matching presentations." : "Your first story starts here."}</h2>
          <p>
            {search
              ? "Try another title."
              : "Create a private presentation draft in a client workspace."}
          </p>
          {!search && <CreateDialog kind="presentation" />}
        </div>
      ) : (
        <div className="record-list">
          {records.map((p) => (
            <article className="record" key={p.id}>
              <div>
                <h3>{p.title}</h3>
                <p>
                  {data.workspaces.find((w) => w.id === p.workspace_id)?.name} ·{" "}
                  {p.status.replace("_", " ")} <LockKeyhole size={11} className="inline ml-1" />
                </p>
              </div>
              <div className="flex gap-2">
                <Button
                  variant="outline"
                  size="icon"
                  title="Edit draft details"
                  aria-label={`Edit ${p.title}`}
                  onClick={() => setSelected({ ...p })}
                >
                  <Pencil />
                </Button>
                <Button
                  variant="outline"
                  size="icon"
                  title="Duplicate draft"
                  aria-label={`Duplicate ${p.title}`}
                  onClick={async () => {
                    try {
                      await createFn({ data: p.id });
                      await refresh();
                      toast.success("Draft duplicated.");
                    } catch (e) {
                      toast.error(e instanceof Error ? e.message : "Unable to duplicate.");
                    }
                  }}
                >
                  <Copy />
                </Button>
                <Button
                  variant="outline"
                  size="icon"
                  title="Delete draft"
                  aria-label={`Delete ${p.title}`}
                  onClick={() => setDeleting(p)}
                >
                  <Trash2 />
                </Button>
              </div>
            </article>
          ))}
        </div>
      )}
      <Dialog
        open={!!selected}
        onOpenChange={(open) => {
          if (!open) setSelected(null);
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Edit draft details</DialogTitle>
            <DialogDescription>
              Private presentation metadata. Chapter editing comes in the next phase.
            </DialogDescription>
          </DialogHeader>
          {selected && (
            <form onSubmit={save}>
              <label className="field">
                Title
                <input
                  value={selected.title}
                  maxLength={200}
                  required
                  onChange={(e) => setSelected({ ...selected, title: e.target.value })}
                />
              </label>
              <label className="field">
                Subtitle
                <input
                  value={selected.subtitle}
                  maxLength={500}
                  onChange={(e) => setSelected({ ...selected, subtitle: e.target.value })}
                />
              </label>
              <label className="field">
                Description
                <textarea
                  value={selected.description}
                  maxLength={5000}
                  rows={3}
                  onChange={(e) => setSelected({ ...selected, description: e.target.value })}
                />
              </label>
              <label className="field">
                Status
                <select
                  value={selected.status}
                  onChange={(e) => setSelected({ ...selected, status: e.target.value })}
                >
                  <option value="draft">Draft</option>
                  <option value="in_review">In review</option>
                  <option value="archived">Archived</option>
                </select>
              </label>
              <Button className="mt-6 w-full" type="submit" disabled={busy}>
                {busy ? "Saving…" : "Save draft"}
              </Button>
            </form>
          )}
        </DialogContent>
      </Dialog>
      <Dialog
        open={!!deleting}
        onOpenChange={(open) => {
          if (!open) setDeleting(null);
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete presentation?</DialogTitle>
            <DialogDescription>
              “{deleting?.title}” will be permanently removed. This cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <div className="flex justify-end gap-3">
            <Button variant="outline" onClick={() => setDeleting(null)}>
              Cancel
            </Button>
            <Button
              variant="destructive"
              disabled={busy}
              onClick={async () => {
                if (!deleting) return;
                setBusy(true);
                try {
                  await deleteFn({ data: deleting.id });
                  await refresh();
                  setDeleting(null);
                  toast.success("Presentation deleted.");
                } catch (e) {
                  toast.error(e instanceof Error ? e.message : "Unable to delete.");
                } finally {
                  setBusy(false);
                }
              }}
            >
              Delete presentation
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
