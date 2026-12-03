import { createFileRoute } from "@tanstack/react-router";
import { PublicPage } from "@/components/marketing/public-page";
import { ProductDemo } from "@/components/marketing/product-demo";
import { pageHead } from "@/lib/presenterhq/seo";
import socialCard from "@/assets/presenterhq_social_card.jpg.asset.json";
const socialImage = `https://presenterhq.com${socialCard.url}`;
export const Route = createFileRoute("/examples")({
  head: () => {
    const h = pageHead(
      "Explore the Experience",
      "Explore a four-chapter illustrative PresenterHQ experience.",
      "/examples",
    );
    return {
      ...h,
      meta: [
        ...h.meta,
        { property: "og:image", content: socialImage },
        { name: "twitter:image", content: socialImage },
      ],
    };
  },
  component: () => (
    <PublicPage
      title="The future, by design."
      description="An illustrative chapter-based experience. This public example contains no client strategy, actual business results or attached narration."
    >
      <ProductDemo />
    </PublicPage>
  ),
});
