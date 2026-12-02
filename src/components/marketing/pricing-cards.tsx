import { Link } from "@tanstack/react-router";
import { ArrowUpRight, Check } from "lucide-react";
import { Button } from "@/components/ui/button";
export type Plan = {
  id: string;
  name: string;
  monthly_price: number;
  presentation_limit: number;
  workspace_limit: number;
  provisional: boolean;
};
export function PricingCards({ plans }: { plans: Plan[] }) {
  return (
    <>
      <div className="pricing-grid">
        {plans.map((plan) => (
          <article key={plan.id} className="price-card">
            <h3>{plan.name}</h3>
            <div className="price-value">
              ${plan.monthly_price}
              <small> / month</small>
            </div>
            <p className="flex items-center gap-2">
              <Check size={15} />
              {plan.presentation_limit} active presentations
            </p>
            <p className="flex items-center gap-2">
              <Check size={15} />
              {plan.workspace_limit} {plan.workspace_limit === 1 ? "workspace" : "workspaces"}
            </p>
            <Button asChild variant="outline" className="mt-6 w-full">
              <Link to="/auth" search={{ mode: "signup" }}>
                Create an account <ArrowUpRight />
              </Link>
            </Button>
          </article>
        ))}
      </div>
      <p className="mt-5 text-xs text-muted-foreground">
        Provisional pricing concepts. Paid subscriptions are not yet available; no payment is
        collected.
      </p>
    </>
  );
}
