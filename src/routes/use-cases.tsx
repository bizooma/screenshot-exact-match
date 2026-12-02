import { createFileRoute, Outlet, useLocation } from "@tanstack/react-router";
import { PublicPage } from "@/components/marketing/public-page";
import { UseCaseGrid } from "@/components/marketing/usecases";
import { pageHead } from "@/lib/presenterhq/seo";
export const Route = createFileRoute("/use-cases")({
  head: () =>
    pageHead(
      "Use Cases",
      "PresenterHQ for strategic plans, proposals, annual reports and client experiences.",
      "/use-cases",
    ),
  component: UseCases,
});
function UseCases() {
  const location = useLocation();
  return location.pathname === "/use-cases" ? (
    <PublicPage
      title="Built for ideas that matter."
      description="A reusable platform for agencies, consultants, businesses and nonprofits. Bring your own content into a private workspace."
    >
      <UseCaseGrid />
      <Outlet />
    </PublicPage>
  ) : (
    <Outlet />
  );
}
