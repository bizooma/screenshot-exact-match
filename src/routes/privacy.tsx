import { createFileRoute } from "@tanstack/react-router";
import { PublicPage } from "@/components/marketing/public-page";
import { pageHead } from "@/lib/presenterhq/seo";
export const Route = createFileRoute("/privacy")({
  head: () =>
    pageHead(
      "Privacy Policy",
      "PresenterHQ stores account details, organization memberships, private workspaces, presentation drafts and uploaded media to provide the service. Access is ",
      "/privacy",
    ),
  component: () => (
    <PublicPage
      title={"Your content. Your audience."}
      description={
        "PresenterHQ stores account details, organization memberships, private workspaces, presentation drafts and uploaded media to provide the service. Access is restricted to authorized members. Public examples do not contain client data. Paid AI processing and audience analytics are not enabled in this foundation. This is a preliminary privacy notice, pending legal review and the operator\u2019s contact and retention details before commercial launch."
      }
    />
  ),
});
