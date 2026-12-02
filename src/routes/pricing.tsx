import { createFileRoute } from "@tanstack/react-router";
import { queryOptions, useSuspenseQuery } from "@tanstack/react-query";
import { PublicPage } from "@/components/marketing/public-page";
import { PricingCards } from "@/components/marketing/pricing-cards";
import { getPlans } from "@/lib/presenterhq/plans.functions";
import { pageHead } from "@/lib/presenterhq/seo";
const plans = queryOptions({ queryKey: ["public-plans"], queryFn: () => getPlans() });
export const Route = createFileRoute("/pricing")({
  loader: ({ context }) => context.queryClient.ensureQueryData(plans),
  head: () =>
    pageHead(
      "Pricing",
      "Explore provisional Creator, Professional and Agency subscription concepts.",
      "/pricing",
    ),
  component: Pricing,
});
function Pricing() {
  const { data } = useSuspenseQuery(plans);
  return (
    <PublicPage
      title="A plan for your next chapter."
      description="Provisional subscription concepts for independent creators, teams and agencies. No paid subscription or payment processing is active."
    >
      <PricingCards plans={data} />
    </PublicPage>
  );
}
