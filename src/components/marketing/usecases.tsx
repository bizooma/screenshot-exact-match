import { Link } from "@tanstack/react-router";
import { ArrowUpRight } from "lucide-react";
export const useCases = [
  ["strategic-plans", "Strategic business plans"],
  ["marketing-plans", "Marketing plans"],
  ["sales-proposals", "Sales proposals"],
  ["investor-presentations", "Investor presentations"],
  ["business-audits", "Business audits"],
  ["software-proposals", "Software development proposals"],
  ["training", "Training & education"],
  ["client-onboarding", "Client onboarding"],
  ["nonprofit-strategy", "Nonprofit strategic initiatives"],
  ["annual-reports", "Annual reports"],
  ["product-launches", "Product launches"],
  ["executive-presentations", "Executive presentations"],
] as const;
export function UseCaseGrid() {
  return (
    <div className="usecase-grid">
      {useCases.map(([slug, title]) => (
        <Link key={slug} className="usecase-link" to="/use-cases/$slug" params={{ slug }}>
          {title}
          <ArrowUpRight />
        </Link>
      ))}
    </div>
  );
}
