import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Presentation, ArrowUpRight, LockKeyhole } from "lucide-react";
import { useFoundation } from "@/components/app/foundation-context";
import { CreateDialog } from "@/components/app/create-dialog";
import { getSummary } from "@/lib/presenterhq/foundation.functions";
import { pageHead } from "@/lib/presenterhq/seo";
export const Route = createFileRoute("/_authenticated/app/dashboard")({
  head: () =>
    pageHead(
      "Dashboard",
      "Your private PresenterHQ presentation and workspace overview.",
      "/app/dashboard",
      true,
    ),
  component: Dashboard,
});
function Dashboard() {
  const { data, organizationId } = useFoundation();
  const { data: summary } = useQuery({
    queryKey: ["summary", organizationId],
    queryFn: () => getSummary({ data: organizationId }),
    enabled: !!organizationId,
  });
  const presentations = data.presentations.filter((p) => p.organization_id === organizationId);
  return (
    <>
      <div className="app-title">
        <div>
          <p className="text-xs text-muted-foreground mb-2">YOUR WORK, BEYOND THE PRESENTATION</p>
          <h1>
            Welcome{data.profile?.full_name ? `, ${data.profile.full_name.split(" ")[0]}` : " back"}
            .
          </h1>
        </div>
        <CreateDialog kind="presentation" />
      </div>
      <div className="stats-grid">
        {[
          ["Active presentations", summary?.active],
          ["Client workspaces", summary?.workspaces],
          ["Media assets", summary?.media],
        ].map(([label, value]) => (
          <article key={label} className="stat">
            <p>{label}</p>
            <strong>{value ?? "—"}</strong>
          </article>
        ))}
      </div>
      <div className="app-title">
        <h2 className="text-lg font-semibold">Recent presentations</h2>
        <Link className="text-xs flex items-center gap-2" to="/app/presentations">
          View all <ArrowUpRight size={14} />
        </Link>
      </div>
      {presentations.length === 0 ? (
        <div className="empty-state">
          <Presentation size={32} />
          <h2>A blank canvas. Endless possibilities.</h2>
          <p>Start with a private workspace, then create your first presentation draft.</p>
          <CreateDialog
            kind={
              data.workspaces.some((w) => w.organization_id === organizationId)
                ? "presentation"
                : "workspace"
            }
          />
        </div>
      ) : (
        <div className="record-list">
          {presentations.slice(0, 5).map((p) => (
            <Link key={p.id} to="/app/presentations" className="record">
              <div>
                <h3>{p.title}</h3>
                <p>
                  {data.workspaces.find((w) => w.id === p.workspace_id)?.name} ·{" "}
                  {p.status.replace("_", " ")}
                </p>
              </div>
              <LockKeyhole size={17} className="text-muted-foreground" />
            </Link>
          ))}
        </div>
      )}
    </>
  );
}
