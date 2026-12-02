import { createFileRoute } from "@tanstack/react-router";
import { foundationQuery } from "@/lib/presenterhq/queries";
import { AppLayout } from "@/components/app/app-layout";
import { pageHead } from "@/lib/presenterhq/seo";
export const Route = createFileRoute("/_authenticated/app")({
  loader: ({ context }) => context.queryClient.ensureQueryData(foundationQuery),
  head: () =>
    pageHead(
      "Your Organization",
      "Your private PresenterHQ organization and workspaces.",
      "/app",
      true,
    ),
  component: AppLayout,
});
