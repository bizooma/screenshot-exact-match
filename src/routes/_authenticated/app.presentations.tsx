import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { Presentation, Search, Pencil, Trash2, Copy, LockKeyhole, LayoutGrid, List, Eye, Archive, ArchiveRestore, Globe, Upload, X } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { duplicateStudio, publishStudio, unpublishStudio } from "@/lib/presenterhq/studio.functions";
import { useFoundation, type Foundation } from "@/components/app/foundation-context";
import { CreateDialog } from "@/components/app/create-dialog";
import { ImportDialog } from "@/components/presentation/import-dialog";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import {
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
    [busy, setBusy] = useState(false),[view,setView]=useState("grid"),[statusFilter,setStatusFilter]=useState("all"),[spaceFilter,setSpaceFilter]=useState("all"),[typeFilter,setTypeFilter]=useState("all"),[sort,setSort]=useState("updated");
  const saveFn = useServerFn(updatePresentation),
    deleteFn = useServerFn(deletePresentation),
    createFn = useServerFn(duplicateStudio),publishFn=useServerFn(publishStudio),unpublishFn=useServerFn(unpublishStudio);
  const records = data.presentations.filter(
    (p) =>
      p.organization_id === organizationId && p.title.toLowerCase().includes(search.toLowerCase()) && (statusFilter==="all"||statusFilter==="published"&&!!p.published_revision_id||p.status===statusFilter) && (spaceFilter==="all"||p.workspace_id===spaceFilter) && (typeFilter==="all"||p.presentation_type===typeFilter),
  ).sort((a,b)=>sort==="title"?a.title.localeCompare(b.title):sort==="oldest"?a.updated_at.localeCompare(b.updated_at):b.updated_at.localeCompare(a.updated_at));
  const coverAssets=data.media.filter(m=>records.some(p=>p.cover_asset_id===m.id));
  const {data:coverUrls={}}=useQuery({queryKey:["presentation-covers",coverAssets.map(a=>a.id)],enabled:coverAssets.length>0,staleTime:120000,refetchInterval:180000,queryFn:async()=>{const result=await supabase.storage.from("presenterhq-media").createSignedUrls(coverAssets.map(a=>a.storage_path),300);if(result.error)throw result.error;const urls:Record<string,string>={};for(const a of result.data??[]){const asset=coverAssets.find(m=>m.storage_path===a.path);if(asset&&a.signedUrl)urls[asset.id]=a.signedUrl;}return urls;}});
  async function archive(p:Draft){try{if(p.published_revision_id&&!window.confirm("Archive and hide this presentation from viewers?"))return;await saveFn({data:{id:p.id,updated_at:p.updated_at,title:p.title,subtitle:p.subtitle,description:p.description,status:p.status==="archived"?"draft":"archived"}});await refresh();toast.success(p.status==="archived"?"Presentation restored.":"Presentation archived.");}catch(e){toast.error(e instanceof Error?e.message:"Unable to archive.");}}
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
          <p className="mt-2 text-sm text-muted-foreground">Create, refine and share your next chapter.</p>
        </div>
        <div className="flex flex-wrap gap-2"><ImportDialog/><CreateDialog kind="presentation" /></div>
      </div>
      <div className="presentations-tools"><label className="field search-field">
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
      <label className="field">Workspace<select value={spaceFilter} onChange={e=>setSpaceFilter(e.target.value)}><option value="all">All workspaces</option>{data.workspaces.filter(w=>w.organization_id===organizationId).map(w=><option value={w.id} key={w.id}>{w.name}</option>)}</select></label><label className="field">Status<select value={statusFilter} onChange={e=>setStatusFilter(e.target.value)}>{["all","draft","in_review","published","archived"].map(x=><option key={x} value={x}>{x==="all"?"All statuses":x.replace("_"," ")}</option>)}</select></label><label className="field">Type<select value={typeFilter} onChange={e=>setTypeFilter(e.target.value)}>{["all","custom","strategic_plan","marketing_plan","proposal","annual_report"].map(x=><option key={x} value={x}>{x==="all"?"All types":x.replaceAll("_"," ")}</option>)}</select></label><label className="field">Sort<select value={sort} onChange={e=>setSort(e.target.value)}><option value="updated">Recently modified</option><option value="oldest">Oldest modified</option><option value="title">Title A–Z</option></select></label><div className="view-toggle"><Button variant="ghost" size="icon" title="Grid view" aria-label="Grid view" data-active={view==="grid"} onClick={()=>setView("grid")}><LayoutGrid/></Button><Button variant="ghost" size="icon" title="List view" aria-label="List view" data-active={view==="list"} onClick={()=>setView("list")}><List/></Button></div></div>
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
        <div className="record-list presentation-records" data-view={view}>
          {records.map((p) => (
            <article className="record" key={p.id}>
              <div className="presentation-cover">{p.cover_asset_id&&coverUrls[p.cover_asset_id]?<img src={coverUrls[p.cover_asset_id]} alt={`${p.title} cover`} loading="lazy"/>:<Presentation size={32}/>}</div><div className="presentation-record-info">
                <h3>{p.title}</h3>
                <p>
                  {data.workspaces.find((w) => w.id === p.workspace_id)?.name} ·{" "}
                  {p.presentation_type.replaceAll("_", " ")}
                </p>
                <div className="presentation-record-meta"><span>{p.presentation_chapters[0]?.count??0} chapters</span><span>{new Date(p.updated_at).toLocaleDateString()}</span><span>{p.status.replaceAll("_"," ")}</span></div><div className="presentation-record-meta"><span className="presentation-record-status">{p.published_revision_id&&p.status!=="archived"?(p.publication_visibility==="public"?<Globe size={11}/>:<LockKeyhole size={11}/>):<LockKeyhole size={11}/>} {p.published_revision_id&&p.status!=="archived"?`${p.publication_visibility} · published`:"Not published"}</span></div>
              </div>
              <div className="presentation-record-actions">{data.editableWorkspaceIds.includes(p.workspace_id)&&<><Button variant="outline" size="sm" asChild><Link to="/studio/$presentationId" params={{presentationId:p.id}}><Pencil/>Studio</Link></Button><Button variant="outline" size="icon" title="Preview draft" asChild><Link to="/preview/$presentationId" params={{presentationId:p.id}} aria-label={`Preview ${p.title}`}><Eye/></Link></Button></>}{p.published_revision_id&&p.status!=="archived"&&<Button variant="outline" size="icon" title="View published presentation" asChild><Link to={p.publication_visibility==="public"?"/p/$presentationId":"/view/$presentationId"} params={{presentationId:p.id}} aria-label={`View ${p.title}`}><Globe/></Link></Button>}
              {data.editableWorkspaceIds.includes(p.workspace_id)&&<>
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
                <Button variant="outline" size="icon" aria-label={`${p.status==="archived"?"Restore":"Archive"} ${p.title}`} title={p.status==="archived"?"Restore presentation":"Archive presentation"} onClick={()=>void archive(p)}>{p.status==="archived"?<ArchiveRestore/>:<Archive/>}</Button>
                {p.status!=="archived"&&<Button variant="outline" size="icon" title={p.published_revision_id?"Unpublish":"Publish privately"} aria-label={`${p.published_revision_id?"Unpublish":"Publish"} ${p.title}`} onClick={async()=>{if(!window.confirm(p.published_revision_id?"Unpublish this presentation?":"Publish the saved draft privately?"))return;try{if(p.published_revision_id)await unpublishFn({data:p.id});else await publishFn({data:{id:p.id,version:p.draft_version,visibility:"private"}});await refresh();toast.success(p.published_revision_id?"Presentation unpublished.":"Private revision published.");}catch(e){toast.error(e instanceof Error?e.message:"Unable to change publication.");}}}>{p.published_revision_id?<X/>:<Upload/>}</Button>}
                <Button
                  variant="outline"
                  size="icon"
                  title="Delete draft"
                  aria-label={`Delete ${p.title}`}
                  onClick={() => setDeleting(p)}
                >
                  <Trash2 />
                </Button>
                </>}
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
              Update the draft details without changing a published revision.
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
