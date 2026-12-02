import { useEffect, useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { ArrowRight } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Brand } from "@/components/marketing/brand";
import { pageHead } from "@/lib/presenterhq/seo";
import { safeNext } from "@/lib/presenterhq/rules";
export const Route = createFileRoute("/auth")({
  validateSearch: (
    s: Record<string, unknown>,
  ): { mode?: "signup" | "forgot" | "signin"; next?: string } => ({
    mode: s["mode"] === "signup" ? "signup" : s["mode"] === "forgot" ? "forgot" : "signin",
    next: safeNext(s["next"]),
  }),
  head: () =>
    pageHead("Sign In", "Sign in or create a verified PresenterHQ account.", "/auth", true),
  component: Auth,
});
function Auth() {
  const { mode = "signin", next = "/app/dashboard" } = Route.useSearch();
  const navigate = useNavigate();
  const [email, setEmail] = useState(""),
    [password, setPassword] = useState(""),
    [name, setName] = useState(""),
    [error, setError] = useState(""),
    [message, setMessage] = useState(""),
    [busy, setBusy] = useState(false);
  useEffect(() => {
    void supabase.auth.getUser().then(({ data }) => {
      if (data.user && mode !== "forgot") void navigate({ to: safeNext(next) });
    });
  }, [mode, next, navigate]);
  useEffect(() => {
    setError("");
    setMessage("");
  }, [mode]);
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      if (mode === "forgot") {
        const result = await supabase.auth.resetPasswordForEmail(email, {
          redirectTo: window.location.origin + "/reset-password",
        });
        if (result.error) throw result.error;
        setMessage("Check your email for a password reset link.");
      } else if (mode === "signup") {
        const result = await supabase.auth.signUp({
          email,
          password,
          options: { emailRedirectTo: window.location.origin, data: { full_name: name } },
        });
        if (result.error) throw result.error;
        if (result.data.session) await navigate({ to: safeNext(next) });
        else setMessage("Check your email to confirm your account, then sign in.");
      } else {
        const result = await supabase.auth.signInWithPassword({ email, password });
        if (result.error) throw result.error;
        await navigate({ to: safeNext(next) });
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Unable to continue.");
    } finally {
      setBusy(false);
    }
  }
  const title =
    mode === "signup"
      ? "Create your account"
      : mode === "forgot"
        ? "Reset your password"
        : "Welcome back.";
  return (
    <div className="auth-shell">
      <aside className="auth-brand">
        <Link to="/">
          <Brand />
        </Link>
        <div>
          <div className="eyebrow justify-start mb-6">Beyond the Presentation.</div>
          <h2>Your ideas deserve an extraordinary experience.</h2>
          <p>Create. Narrate. Engage. Execute.</p>
        </div>
        <p className="text-xs">Created by Bizooma.</p>
      </aside>
      <main className="auth-form-area">
        <div className="auth-form">
          <h1>{title}</h1>
          <p className="text-sm text-muted-foreground mt-3">
            {mode === "signup"
              ? "Start your next chapter with PresenterHQ."
              : mode === "forgot"
                ? "We’ll send a secure recovery link."
                : "Your next chapter is waiting."}
          </p>
          {message ? (
            <div role="status" className="mt-8 border border-border p-5 rounded-md text-sm">
              <p>{message}</p>
              <Button asChild variant="outline" className="mt-5">
                <Link to="/auth" search={{ mode: "signin", next }}>
                  Back to sign in
                </Link>
              </Button>
            </div>
          ) : (
            <form onSubmit={submit}>
              {mode === "signup" && (
                <label className="field">
                  Full name
                  <input
                    autoComplete="name"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    maxLength={120}
                    required
                  />
                </label>
              )}
              <label className="field">
                Email address
                <input
                  type="email"
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                />
              </label>
              {mode !== "forgot" && (
                <label className="field">
                  Password
                  <input
                    type="password"
                    autoComplete={mode === "signup" ? "new-password" : "current-password"}
                    value={password}
                    minLength={8}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                  />
                </label>
              )}
              {mode === "signin" && (
                <Link
                  to="/auth"
                  search={{ mode: "forgot", next }}
                  className="text-xs block text-right mt-3"
                >
                  Forgot password?
                </Link>
              )}
              {error && (
                <p className="form-error" role="alert">
                  {error}
                </p>
              )}
              <Button className="mt-6 w-full" size="lg" type="submit" disabled={busy}>
                {busy
                  ? "Please wait…"
                  : mode === "signup"
                    ? "Create account"
                    : mode === "forgot"
                      ? "Send reset link"
                      : "Sign in"}
                <ArrowRight />
              </Button>
            </form>
          )}
          <p className="mt-6 text-xs text-muted-foreground">
            {mode === "signup" ? "Already have an account?" : "New to PresenterHQ?"}{" "}
            <Link
              className="text-foreground font-semibold"
              to="/auth"
              search={{ mode: mode === "signup" ? "signin" : "signup", next }}
            >
              {mode === "signup" ? "Sign in" : "Create an account"}
            </Link>
          </p>
          <p className="mt-6 text-[11px] text-muted-foreground">
            By creating an account, you agree to the{" "}
            <Link to="/terms" className="underline">
              Terms
            </Link>{" "}
            and{" "}
            <Link to="/privacy" className="underline">
              Privacy Policy
            </Link>
            .
          </p>
        </div>
      </main>
    </div>
  );
}
