import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { updateWorkspace, deleteWorkspace } from "@/lib/presenterhq/foundation.functions";
import { Pencil, Trash2 } from "lucide-react";
import { createFileRoute } from "@tanstack/react-router";
import { FolderOpen, LockKeyhole } from "lucide-react";
import { useFoundation } from "@/components/app/foundation-context";
import { CreateDialog } from "@/components/app/create-dialog";
import { pageHead } from "@/lib/presenterhq/seo";
export const Route = createFileRoute("/_authenticated/app/workspaces")({
  head: () =>
    pageHead(
      "Workspaces",
      "Manage your authorized private client workspaces.",
      "/app/workspaces",
      true,
    ),
  component: Workspaces,
});
function Workspaces() {
  const { data, organizationId, refresh } = useFoundation();
  const [selected, setSelected] = useState<(typeof data.workspaces)[number] | null>(null),
    [deleting, setDeleting] = useState<string | null>(null),
    [busy, setBusy] = useState(false);
  const update = useServerFn(updateWorkspace),
    remove = useServerFn(deleteWorkspace);
  const spaces = data.workspaces.filter((w) => w.organization_id === organizationId);
  return (
    <>
      <div className="app-title">
        <div>
          <h1>Workspaces</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            A private home for every client and project.
          </p>
        </div>
        <CreateDialog kind="workspace" />
      </div>
      {spaces.length === 0 ? (
        <div className="empty-state">
          <FolderOpen size={35} />
          <h2>Make space for your next project.</h2>
          <p>Your organization has no authorized workspaces yet.</p>
          <CreateDialog kind="workspace" />
        </div>
      ) : (
        <div className="record-list">
          {spaces.map((w) => (
            <article key={w.id} className="record">
              <div>
                <h3>{w.name}</h3>
                <p>{w.description || "Private client workspace"}</p>
              </div>
              <span className="flex gap-2 items-center text-xs text-muted-foreground">
                <LockKeyhole size={14} />
                Private
                <Button
                  variant="outline"
                  size="icon"
                  title="Edit workspace"
                  aria-label={`Edit workspace ${w.name}`}
                  onClick={() => setSelected({ ...w })}
                >
                  <Pencil />
                </Button>
                <Button
                  variant="outline"
                  size="icon"
                  title="Delete workspace"
                  aria-label={`Delete workspace ${w.name}`}
                  onClick={() => setDeleting(w.id)}
                >
                  <Trash2 />
                </Button>
              </span>
            </article>
          ))}
        </div>
      )}
      <Dialog
        open={!!selected}
        onOpenChange={(v) => {
          if (!v) setSelected(null);
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Edit workspace</DialogTitle>
            <DialogDescription>
              Update this private workspace’s name and description.
            </DialogDescription>
          </DialogHeader>
          {selected && (
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                setBusy(true);
                try {
                  await update({
                    data: {
                      id: selected.id,
                      name: selected.name,
                      description: selected.description,
                    },
                  });
                  await refresh();
                  setSelected(null);
                  toast.success("Workspace saved.");
                } catch (e) {
                  toast.error(e instanceof Error ? e.message : "Unable to save.");
                } finally {
                  setBusy(false);
                }
              }}
            >
              <label className="field">
                Name
                <input
                  value={selected.name}
                  required
                  maxLength={120}
                  onChange={(e) => setSelected({ ...selected, name: e.target.value })}
                />
              </label>
              <label className="field">
                Description
                <textarea
                  value={selected.description}
                  maxLength={1000}
                  onChange={(e) => setSelected({ ...selected, description: e.target.value })}
                />
              </label>
              <Button className="mt-6" disabled={busy} type="submit">
                Save workspace
              </Button>
            </form>
          )}
        </DialogContent>
      </Dialog>
      <Dialog
        open={!!deleting}
        onOpenChange={(v) => {
          if (!v) setDeleting(null);
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete workspace?</DialogTitle>
            <DialogDescription>
              This permanently removes the workspace, its presentations and its invitations.
              Organization media is not deleted.
            </DialogDescription>
          </DialogHeader>
          <Button
            variant="destructive"
            disabled={busy}
            onClick={async () => {
              if (!deleting) return;
              setBusy(true);
              try {
                await remove({ data: deleting });
                await refresh();
                setDeleting(null);
                toast.success("Workspace deleted.");
              } catch (e) {
                toast.error(e instanceof Error ? e.message : "Unable to delete.");
              } finally {
                setBusy(false);
              }
            }}
          >
            Delete workspace
          </Button>
        </DialogContent>
      </Dialog>
    </>
  );
}
