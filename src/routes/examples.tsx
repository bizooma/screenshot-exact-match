import { createFileRoute } from "@tanstack/react-router";
import { PublicPage } from "@/components/marketing/public-page";
import { ProductDemo } from "@/components/marketing/product-demo";
import { pageHead } from "@/lib/presenterhq/seo";
import city from "@/assets/presenter-city.asset.json";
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
        { property: "og:image", content: city.url },
        { name: "twitter:image", content: city.url },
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
