import { createFileRoute } from "@tanstack/react-router";
import { PublicPage } from "@/components/marketing/public-page";
import { pageHead } from "@/lib/presenterhq/seo";
export const Route = createFileRoute("/terms")({
  head: () =>
    pageHead(
      "Terms of Service",
      "PresenterHQ is currently in development. You retain responsibility for the content you upload and the permissions you grant. Upload only material you are a",
      "/terms",
    ),
  component: () => (
    <PublicPage
      title={"A foundation for meaningful experiences."}
      description={
        "PresenterHQ is currently in development. You retain responsibility for the content you upload and the permissions you grant. Upload only material you are authorized to use. Proposed subscription prices are not active offers and no payment is collected. Initiative decisions are not legally binding electronic signatures. These preliminary terms require legal review before commercial release."
      }
    />
  ),
});
