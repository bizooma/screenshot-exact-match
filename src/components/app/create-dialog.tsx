import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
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
} from "@/lib/presenterhq/foundation.functions";
import { createFromTemplate } from "@/lib/presenterhq/studio.functions";
import { templatesQuery } from "@/lib/presenterhq/studio-queries";
import { useFoundation } from "./foundation-context";
export function CreateDialog({ kind }: { kind: "organization" | "workspace" | "presentation" }) {
  const [open, setOpen] = useState(false),
    [name, setName] = useState(""),
    [workspace, setWorkspace] = useState(""),
    [chosenOrg,setChosenOrg]=useState(""),
    [template,setTemplate]=useState(""),
    [presentationType,setPresentationType]=useState<"custom"|"strategic_plan"|"marketing_plan"|"proposal"|"annual_report">("custom"),
    [busy, setBusy] = useState(false);
  const navigate=useNavigate();
  const {data:templates=[]}=useQuery({...templatesQuery,enabled:open&&kind==="presentation"});
  const { data, organizationId, setOrganizationId, refresh } = useFoundation();
  const orgFn = useServerFn(createOrganization),
    workspaceFn = useServerFn(createWorkspace),
    presentationFn = useServerFn(createFromTemplate);
  const targetOrg=chosenOrg||organizationId;
  const spaces = data.workspaces.filter((w) => w.organization_id === targetOrg && (kind!=="presentation"||data.editableWorkspaceIds.includes(w.id)));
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
        const created=await presentationFn({
          data: {
            title: name,
            organizationId: targetOrg,
            workspaceId,
            presentationType,
            templateId:template,
          },
        });
        await refresh();
        setOpen(false);
        setName("");
        setOrganizationId(targetOrg);
        await navigate({to:"/studio/$presentationId",params:{presentationId:created.id}});
        toast.success("Presentation created.");
        return;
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
                maxLength={kind==="presentation"?200:120}
                value={name}
                onChange={(e) => setName(e.target.value)}
                autoFocus
              />
            </label>
            {kind === "presentation" && (
              <><label className="field">Organization<select value={targetOrg} onChange={e=>{setChosenOrg(e.target.value);setWorkspace("");}}>{data.organizations.map(o=><option value={o.id} key={o.id}>{o.name}</option>)}</select></label>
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
              <label className="field">Presentation type<select value={presentationType} onChange={e=>setPresentationType(e.target.value as typeof presentationType)}>{[["custom","Custom"],["strategic_plan","Strategic plan"],["marketing_plan","Marketing plan"],["proposal","Business proposal"],["annual_report","Annual business review"]].map(([value,label])=><option key={value} value={value}>{label}</option>)}</select></label>
              <label className="field">Starter template<select value={template} onChange={e=>{setTemplate(e.target.value);const t=templates.find(t=>t.id===e.target.value);if(t&&["strategic_plan","proposal","annual_report"].includes(t.presentation_type))setPresentationType(t.presentation_type as typeof presentationType);}}><option value="">Blank presentation</option>{templates.map(t=><option value={t.id} key={t.id}>{t.name}</option>)}</select></label>{template&&<p className="template-note">{templates.find(t=>t.id===template)?.description}</p>}</>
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
