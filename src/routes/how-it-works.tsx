import { createFileRoute, Link } from "@tanstack/react-router";
import { PublicPage } from "@/components/marketing/public-page";
import { pageHead } from "@/lib/presenterhq/seo";
import { Button } from "@/components/ui/button";
export const Route = createFileRoute("/how-it-works")({
  head: () =>
    pageHead(
      "How It Works",
      "Create your organization, organize private client workspaces and start a presentation draft.",
      "/how-it-works",
    ),
  component: () => (
    <PublicPage
      title="From a first idea to what comes next."
      description="Create and verify your account. Set up an organization, create a private client workspace and start a presentation draft. Upload your source media and invite the right collaborators."
    >
      <div className="mt-10 grid gap-8 md:grid-cols-3">
        {["Create your organization", "Organize your workspaces", "Start your presentation"].map(
          (title, i) => (
            <article key={title}>
              <span className="text-primary font-bold">0{i + 1}</span>
              <h2 className="mt-3 font-semibold text-xl">{title}</h2>
            </article>
          ),
        )}
      </div>
      <p>
        Next phases add the chapter-based Studio, narration, publication and interactive
        experiences. Drafts remain private while the foundation is being developed.
      </p>
      <Button asChild className="mt-8">
        <Link to="/auth" search={{ mode: "signup" }}>
          Create your account
        </Link>
      </Button>
    </PublicPage>
  ),
});
