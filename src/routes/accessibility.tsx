import { createFileRoute } from "@tanstack/react-router";
import { PublicPage } from "@/components/marketing/public-page";
import { pageHead } from "@/lib/presenterhq/seo";
export const Route = createFileRoute("/accessibility")({
  head: () =>
    pageHead(
      "Accessibility Statement",
      "PresenterHQ aims to follow WCAG 2.2 AA principles, including keyboard navigation, visible focus, meaningful labels, readable content and reduced-motion sup",
      "/accessibility",
    ),
  component: () => (
    <PublicPage
      title={"An experience for everyone."}
      description={
        "PresenterHQ aims to follow WCAG 2.2 AA principles, including keyboard navigation, visible focus, meaningful labels, readable content and reduced-motion support. Narration will not be required to understand presentation content. Formal accessibility testing and a public reporting contact are still required before launch."
      }
    />
  ),
});
