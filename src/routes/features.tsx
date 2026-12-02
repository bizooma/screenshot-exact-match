import { createFileRoute } from "@tanstack/react-router";
import { PublicPage } from "@/components/marketing/public-page";
import { Capabilities } from "@/components/marketing/capabilities";
import { pageHead } from "@/lib/presenterhq/seo";
export const Route = createFileRoute("/features")({
  head: () =>
    pageHead(
      "Features",
      "Explore PresenterHQ’s chapter-based creation, narration, interaction and execution roadmap.",
      "/features",
    ),
  component: () => (
    <PublicPage
      title="Beyond what a slide can do."
      description="Private organizations, workspaces, draft presentations and media are the foundation. Chapter creation, professional narration, interactive experiences and strategic execution are the next phases."
    >
      <Capabilities />
    </PublicPage>
  ),
});
