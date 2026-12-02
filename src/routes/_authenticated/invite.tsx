import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { acceptInvitation } from "@/lib/presenterhq/foundation.functions";
import { Button } from "@/components/ui/button";
import { PublicPage } from "@/components/marketing/public-page";
import { pageHead } from "@/lib/presenterhq/seo";
export const Route = createFileRoute("/_authenticated/invite")({
  validateSearch: (s: Record<string, unknown>) => ({
    token: typeof s["token"] === "string" ? s["token"] : "",
  }),
  head: () =>
    pageHead(
      "Accept Invitation",
      "Accept your private PresenterHQ workspace invitation.",
      "/invite",
      true,
    ),
  component: Invitation,
});
function Invitation() {
  const { token } = Route.useSearch();
  const accept = useServerFn(acceptInvitation);
  const [error, setError] = useState(""),
    [done, setDone] = useState(false),
    [busy, setBusy] = useState(false);
  return (
    <PublicPage
      title={done ? "You’re part of the team." : "Your next chapter, together."}
      description={
        done
          ? "Your authorized workspace is now available in your account."
          : "Accept this private invitation using the email address it was sent to."
      }
    >
      {done ? (
        <Button className="mt-8" asChild>
          <Link to="/app/dashboard">Open your workspace</Link>
        </Button>
      ) : (
        <>
          <Button
            className="mt-8"
            disabled={busy || !token}
            onClick={async () => {
              setBusy(true);
              setError("");
              try {
                await accept({ data: token });
                setDone(true);
              } catch (e) {
                setError(e instanceof Error ? e.message : "Unable to accept invitation.");
              } finally {
                setBusy(false);
              }
            }}
          >
            {busy ? "Accepting…" : "Accept invitation"}
          </Button>
          {error && (
            <p className="form-error" role="alert">
              {error}
            </p>
          )}
          {!token && <p role="alert">An invitation link is required.</p>}
        </>
      )}
    </PublicPage>
  );
}
