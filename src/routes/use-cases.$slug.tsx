import { createFileRoute, notFound, Link } from "@tanstack/react-router";
import { PublicPage } from "@/components/marketing/public-page";
import { useCases } from "@/components/marketing/usecases";
import { pageHead } from "@/lib/presenterhq/seo";
import { Button } from "@/components/ui/button";
export const Route = createFileRoute("/use-cases/$slug")({
  loader: ({ params }) => {
    const item = useCases.find(([slug]) => slug === params.slug);
    if (!item) throw notFound();
    return { title: item[1] };
  },
  head: ({ loaderData, params }) =>
    pageHead(
      loaderData?.title ?? "Presentation Use Case",
      `Bring ${loaderData?.title.toLowerCase() ?? "your ideas"} into private, chapter-based PresenterHQ experiences.`,
      `/use-cases/${params.slug}`,
    ),
  component: UseCase,
});
function UseCase() {
  const { title } = Route.useLoaderData();
  return (
    <PublicPage
      title={title}
      description={`Start with your approved content. Organize your ${title.toLowerCase()} in a private client workspace, create a presentation draft and add source media. Chapter editing, narration and interactive content are planned next.`}
    >
      <Button asChild className="mt-8">
        <Link to="/auth" search={{ mode: "signup" }}>
          Start your draft
        </Link>
      </Button>
    </PublicPage>
  );
}
