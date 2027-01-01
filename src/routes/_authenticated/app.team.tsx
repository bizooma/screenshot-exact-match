import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { UserPlus, Copy, UserMinus, Ban } from "lucide-react";
import { useFoundation } from "@/components/app/foundation-context";
import {
  makeInvitation,
  revokeInvitation,
  removeMember,
} from "@/lib/presenterhq/foundation.functions";
import { invitationStatus, organizationRoleLabel } from "@/lib/presenterhq/rules";
import { pageHead } from "@/lib/presenterhq/seo";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
export const Route = createFileRoute("/_authenticated/app/team")({
  head: () =>
    pageHead(
      "Team",
      "Manage PresenterHQ invitations and organization membership.",
      "/app/team",
      true,
    ),
  component: Team,
});
function Team() {
  const { data, organizationId, refresh } = useFoundation();
  const [open, setOpen] = useState(false),
    [email, setEmail] = useState(""),
    [role, setRole] = useState<"admin" | "creator" | "presenter" | "viewer">("viewer"),
    [workspace, setWorkspace] = useState(""),
    [inviteUrl, setInviteUrl] = useState(""),
    [busy, setBusy] = useState(false),
    [removing, setRemoving] = useState<string | null>(null);
  const invite = useServerFn(makeInvitation),
    revoke = useServerFn(revokeInvitation),
    remove = useServerFn(removeMember);
  const spaces = data.workspaces.filter((w) => w.organization_id === organizationId);
  return (
    <>
      <div className="app-title">
        <div>
          <h1>Team</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            Invite the right people to the right workspace.
          </p>
        </div>
        <Button
          onClick={() => {
            setInviteUrl("");
            setOpen(true);
          }}
        >
          <UserPlus />
          Invite member
        </Button>
      </div>
      <h2 className="font-semibold mb-4">Organization members</h2>
      <div className="record-list">
        {data.roles
          .filter((r) => r.organization_id === organizationId)
          .map((r) => (
            <article className="record" key={r.user_id}>
              <div>
                <h3>
                  {r.user_id === data.userId
                    ? data.profile?.full_name || "You"
                    : `Member ${r.user_id.slice(0, 8)}`}
                </h3>
                <p>{organizationRoleLabel(r.role)}</p>
              </div>
              {r.role !== "owner" && (
                <Button
                  variant="outline"
                  size="icon"
                  title="Remove member"
                  aria-label="Remove member"
                  onClick={() => setRemoving(r.user_id)}
                >
                  <UserMinus />
                </Button>
              )}
            </article>
          ))}
      </div>
      <h2 className="font-semibold mb-4 mt-9">Invitations</h2>
      <div className="record-list">
        {data.invitations
          .filter((i) => i.organization_id === organizationId)
          .map((i) => (
            <article className="record" key={i.id}>
              <div>
                <h3>{i.invited_email}</h3>
                <p>
                  {i.assigned_role} ·{" "}
                  {i.workspace_id
                    ? spaces.find((w) => w.id === i.workspace_id)?.name
                    : "Organization"}{" "}
                  · {invitationStatus(i, Date.now())}
                </p>
              </div>
              {!i.revoked_at && !i.accepted_at && (
                <Button
                  variant="outline"
                  size="icon"
                  title="Revoke invitation"
                  aria-label={`Revoke invitation for ${i.invited_email}`}
                  onClick={async () => {
                    try {
                      await revoke({ data: i.id });
                      await refresh();
                      toast.success("Invitation revoked.");
                    } catch (e) {
                      toast.error(e instanceof Error ? e.message : "Unable to revoke.");
                    }
                  }}
                >
                  <Ban />
                </Button>
              )}
            </article>
          ))}
        {!data.invitations.some((i) => i.organization_id === organizationId) && (
          <p className="text-sm text-muted-foreground">No invitations yet.</p>
        )}
      </div>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{inviteUrl ? "Invitation ready" : "Invite a collaborator"}</DialogTitle>
            <DialogDescription>
              {inviteUrl
                ? "Share this link privately with the invited person. It expires in seven days. No email has been sent."
                : "Only the invited, verified email address can accept this invitation."}
            </DialogDescription>
          </DialogHeader>
          {inviteUrl ? (
            <>
              <label className="field">
                Private invitation link
                <input readOnly value={inviteUrl} />
              </label>
              <Button
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(inviteUrl);
                    toast.success("Invitation link copied.");
                  } catch {
                    toast.error("Select and copy the invitation link.");
                  }
                }}
              >
                <Copy />
                Copy link
              </Button>
            </>
          ) : (
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                setBusy(true);
                try {
                  const token = await invite({
                    data: {
                      organization_id: organizationId,
                      email,
                      role,
                      workspace_id: workspace || null,
                    },
                  });
                  if (!token) throw new Error("Unable to create invitation.");
                  setInviteUrl(
                    `${window.location.origin}/invite?token=${encodeURIComponent(token)}`,
                  );
                  await refresh();
                } catch (e) {
                  toast.error(e instanceof Error ? e.message : "Unable to invite.");
                } finally {
                  setBusy(false);
                }
              }}
            >
              <label className="field">
                Email address
                <input
                  type="email"
                  value={email}
                  required
                  onChange={(e) => setEmail(e.target.value)}
                />
              </label>
              <label className="field">
                Access scope
                <select
                  aria-describedby="invitation-scope-description"
                  value={workspace}
                  onChange={(e) => {
                    setWorkspace(e.target.value);
                    if (e.target.value && role === "admin") setRole("viewer");
                  }}
                >
                  <option value="">Organization</option>
                  {spaces.map((w) => (
                    <option key={w.id} value={w.id}>
                      {w.name}
                    </option>
                  ))}
                </select>
              </label>
              <p id="invitation-scope-description" className="mb-4 text-sm text-muted-foreground" aria-live="polite">
                {workspace
                  ? "Access to this workspace only."
                  : "Applies to every workspace in this organization."}
              </p>
              <label className="field">
                Role
                <select
                  value={role}
                  onChange={(e) => {
                    const v = e.target.value;
                    if (v === "admin" || v === "creator" || v === "presenter" || v === "viewer")
                      setRole(v);
                  }}
                >
                  {!workspace && <option value="admin">Administrator</option>}
                  <option value="creator">Creator / editor</option>
                  <option value="presenter">Presenter</option>
                  <option value="viewer">Viewer</option>
                </select>
              </label>
              <Button className="mt-6 w-full" type="submit" disabled={busy}>
                {busy ? "Creating…" : "Create private invitation"}
              </Button>
            </form>
          )}
        </DialogContent>
      </Dialog>
      <Dialog
        open={!!removing}
        onOpenChange={(v) => {
          if (!v) setRemoving(null);
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Remove organization member?</DialogTitle>
            <DialogDescription>
              The member will lose this organization’s workspace access immediately.
            </DialogDescription>
          </DialogHeader>
          <Button
            variant="destructive"
            onClick={async () => {
              if (!removing) return;
              try {
                await remove({ data: { organization_id: organizationId, user_id: removing } });
                await refresh();
                setRemoving(null);
                toast.success("Member removed.");
              } catch (e) {
                toast.error(e instanceof Error ? e.message : "Unable to remove.");
              }
            }}
          >
            Remove member
          </Button>
        </DialogContent>
      </Dialog>
    </>
  );
}
