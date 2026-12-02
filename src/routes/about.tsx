import { createFileRoute } from "@tanstack/react-router";
import { PublicPage } from "@/components/marketing/public-page";
import { pageHead } from "@/lib/presenterhq/seo";
export const Route = createFileRoute("/about")({
  head: () =>
    pageHead(
      "About PresenterHQ",
      "PresenterHQ is a standalone product created by Bizooma. We are building a reusable platform that connects presentation storytelling, professional narration",
      "/about",
    ),
  component: () => (
    <PublicPage
      title={"Beyond the Presentation."}
      description={
        "PresenterHQ is a standalone product created by Bizooma. We are building a reusable platform that connects presentation storytelling, professional narration, audience collaboration and strategy execution. The foundation supports private organizations, client workspaces and presentation drafts."
      }
    />
  ),
});
