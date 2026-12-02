import { useEffect, useState } from "react";
import { Link, Outlet, useNavigate } from "@tanstack/react-router";
import { useSuspenseQuery, useQueryClient } from "@tanstack/react-query";
import {
  LayoutDashboard,
  Presentation,
  FolderOpen,
  Images,
  Users,
  Settings,
  LogOut,
  ArrowUpRight,
} from "lucide-react";
import { Brand } from "@/components/marketing/brand";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { foundationQuery } from "@/lib/presenterhq/queries";
import { FoundationContext } from "./foundation-context";
import { CreateDialog } from "./create-dialog";
const links = [
  ["/app/dashboard", "Dashboard", LayoutDashboard],
  ["/app/presentations", "Presentations", Presentation],
  ["/app/workspaces", "Workspaces", FolderOpen],
  ["/app/media", "Media Library", Images],
  ["/app/team", "Team", Users],
  ["/app/settings", "Settings", Settings],
] as const;
export function AppLayout() {
  const { data } = useSuspenseQuery(foundationQuery);
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const [organizationId, setCurrentOrganization] = useState("");
  const setOrganizationId = (id: string) => {
    sessionStorage.setItem(`presenterhq-organization-${data.userId}`, id);
    setCurrentOrganization(id);
  };
  useEffect(() => {
    if (!data.organizations.some((o) => o.id === organizationId)) {
      const saved = sessionStorage.getItem(`presenterhq-organization-${data.userId}`);
      setCurrentOrganization(
        data.organizations.find((o) => o.id === saved)?.id ?? data.organizations[0]?.id ?? "",
      );
    }
  }, [data.organizations, organizationId, data.userId]);
  const refresh = async () => {
    await queryClient.invalidateQueries({ queryKey: ["foundation"] });
    await queryClient.invalidateQueries({ queryKey: ["summary"] });
  };
  return (
    <FoundationContext.Provider value={{ data, organizationId, setOrganizationId, refresh }}>
      <div className="app-shell">
        <aside className="app-sidebar">
          <Link to="/">
            <Brand />
          </Link>
          <nav className="app-nav" aria-label="Application">
            {links.map(([to, label, Icon]) => (
              <Link to={to} key={to}>
                <Icon />
                {label}
              </Link>
            ))}
          </nav>
          <div className="mt-auto">
            <Button
              variant="glass"
              className="w-full"
              onClick={async () => {
                await supabase.auth.signOut();
                await navigate({ to: "/auth" });
              }}
            >
              <LogOut />
              Sign out
            </Button>
          </div>
        </aside>
        <main className="app-main">
          <header className="app-top">
            <div>
              <label
                htmlFor="organization-select"
                className="block text-[10px] text-muted-foreground mb-2"
              >
                CURRENT ORGANIZATION
              </label>
              <select
                id="organization-select"
                className="font-semibold bg-transparent max-w-full"
                value={organizationId}
                onChange={(e) => setOrganizationId(e.target.value)}
              >
                {data.organizations.length === 0 && <option value="">No organization yet</option>}
                {data.organizations.map((o) => (
                  <option key={o.id} value={o.id}>
                    {o.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="flex items-center gap-4">
              <span className="text-xs text-muted-foreground">
                {data.profile?.full_name || "Your account"}
              </span>
              <CreateDialog kind="organization" />
              <Button variant="outline" asChild size="icon">
                <Link to="/" aria-label="Public website">
                  <ArrowUpRight />
                </Link>
              </Button>
            </div>
          </header>
          {data.organizations.length === 0 ? (
            <div className="empty-state">
              <FolderOpen size={35} />
              <h2>Your next chapter starts here.</h2>
              <p>
                Create an organization to organize your clients, workspaces and presentation drafts.
              </p>
              <CreateDialog kind="organization" />
            </div>
          ) : (
            <Outlet />
          )}
        </main>
      </div>
    </FoundationContext.Provider>
  );
}
