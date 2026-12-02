import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import {
  createOrganization,
  createWorkspace,
  createPresentation,
} from "@/lib/presenterhq/foundation.functions";
import { useFoundation } from "./foundation-context";
export function CreateDialog({ kind }: { kind: "organization" | "workspace" | "presentation" }) {
  const [open, setOpen] = useState(false),
    [name, setName] = useState(""),
    [workspace, setWorkspace] = useState(""),
    [busy, setBusy] = useState(false);
  const { data, organizationId, setOrganizationId, refresh } = useFoundation();
  const orgFn = useServerFn(createOrganization),
    workspaceFn = useServerFn(createWorkspace),
    presentationFn = useServerFn(createPresentation);
  const spaces = data.workspaces.filter((w) => w.organization_id === organizationId);
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      if (kind === "organization") {
        const id = await orgFn({ data: name });
        await refresh();
        if (id) setOrganizationId(id);
      } else if (kind === "workspace") {
        await workspaceFn({ data: { name, organization_id: organizationId, description: "" } });
        await refresh();
      } else {
        const workspaceId = workspace || spaces[0]?.id;
        if (!workspaceId) throw new Error("Create a workspace first.");
        await presentationFn({
          data: {
            title: name,
            organization_id: organizationId,
            workspace_id: workspaceId,
            presentation_type: "custom",
          },
        });
        await refresh();
      }
      setOpen(false);
      setName("");
      toast.success(`${kind.charAt(0).toUpperCase() + kind.slice(1)} created.`);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Unable to create.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <Button onClick={() => setOpen(true)}>
        <Plus />
        New {kind}
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>New {kind}</DialogTitle>
            <DialogDescription>
              {kind === "presentation"
                ? "Start a private presentation draft."
                : `Create your ${kind}.`}
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={submit}>
            <label className="field">
              {kind === "presentation" ? "Presentation title" : "Name"}
              <input
                required
                maxLength={120}
                value={name}
                onChange={(e) => setName(e.target.value)}
                autoFocus
              />
            </label>
            {kind === "presentation" && (
              <label className="field">
                Workspace
                <select
                  value={workspace || spaces[0]?.id || ""}
                  onChange={(e) => setWorkspace(e.target.value)}
                  required
                >
                  <option value="" disabled>
                    Select a workspace
                  </option>
                  {spaces.map((w) => (
                    <option value={w.id} key={w.id}>
                      {w.name}
                    </option>
                  ))}
                </select>
              </label>
            )}
            <Button
              className="mt-6 w-full"
              disabled={busy || !name.trim() || (kind === "presentation" && spaces.length === 0)}
              type="submit"
            >
              {busy ? "Creating…" : `Create ${kind}`}
            </Button>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}
