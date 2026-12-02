import { useEffect, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { PublicPage } from "@/components/marketing/public-page";
import { pageHead } from "@/lib/presenterhq/seo";
export const Route = createFileRoute("/reset-password")({
  head: () =>
    pageHead(
      "Reset Password",
      "Set a new password using a secure PresenterHQ recovery link.",
      "/reset-password",
      true,
    ),
  component: Reset,
});
function Reset() {
  const [recovery, setRecovery] = useState(false),
    [password, setPassword] = useState(""),
    [error, setError] = useState(""),
    [done, setDone] = useState(false),
    [busy, setBusy] = useState(false);
  useEffect(() => {
    const hash = new URLSearchParams(window.location.hash.slice(1));
    setRecovery(hash.get("type") === "recovery");
    if (hash.get("error_description"))
      setError(hash.get("error_description") ?? "Recovery link unavailable.");
  }, []);
  return (
    <PublicPage
      title="Set a new password."
      description="Choose a strong password for your account."
    >
      {done ? (
        <div className="mt-8">
          <p role="status">Your password has been updated.</p>
          <Button asChild className="mt-5">
            <Link to="/app/dashboard">Continue to your account</Link>
          </Button>
        </div>
      ) : recovery ? (
        <form
          className="max-w-sm"
          onSubmit={async (e) => {
            e.preventDefault();
            setBusy(true);
            setError("");
            const { error } = await supabase.auth.updateUser({ password });
            setBusy(false);
            if (error) setError(error.message);
            else setDone(true);
          }}
        >
          <label className="field">
            New password
            <input
              type="password"
              minLength={8}
              required
              autoComplete="new-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </label>
          {error && (
            <p role="alert" className="form-error">
              {error}
            </p>
          )}
          <Button type="submit" className="mt-6" disabled={busy}>
            {busy ? "Updating…" : "Update password"}
          </Button>
        </form>
      ) : (
        <div className="mt-6">
          <p role="alert">
            {error || "Open the recovery link from your email to reset your password."}
          </p>
          <Button asChild variant="outline" className="mt-4">
            <Link to="/auth" search={{ mode: "forgot" }}>
              Request a new link
            </Link>
          </Button>
        </div>
      )}
    </PublicPage>
  );
}
