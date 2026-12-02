import { createFileRoute, redirect } from "@tanstack/react-router";
import { pageHead } from "@/lib/presenterhq/seo";
export const Route = createFileRoute("/_authenticated/app/")({
  beforeLoad: () => {
    throw redirect({ to: "/app/dashboard" });
  },
  head: () => pageHead("Application", "Private PresenterHQ application.", "/app", true),
});
