import { createFileRoute } from "@tanstack/react-router";
import { PublicPage } from "@/components/marketing/public-page";
import { pageHead } from "@/lib/presenterhq/seo";
import { Button } from "@/components/ui/button";
import { Mail } from "lucide-react";
export const Route = createFileRoute("/contact")({
  head: () =>
    pageHead(
      "Contact",
      "Contact PresenterHQ support at support@bizooma.com for account, workspace and presentation questions.",
      "/contact",
    ),
  component: () => (
    <PublicPage
      title={"Let\u2019s talk about your next chapter."}
      description={
        "Questions about your account, a workspace or your next presentation? Contact the Bizooma team."
      }
    >
      <Button asChild variant="outline" size="lg" className="mt-8">
        <a href="mailto:support@bizooma.com">
          <Mail />
          support@bizooma.com
        </a>
      </Button>
    </PublicPage>
  ),
});
