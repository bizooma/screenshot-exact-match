import { createFileRoute, Link } from "@tanstack/react-router";
import { queryOptions, useSuspenseQuery } from "@tanstack/react-query";
import {
  ArrowRight,
  Play,
  PanelsTopLeft,
  AudioLines,
  MousePointer2,
  ListChecks,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { SiteLayout } from "@/components/marketing/site-layout";
import { ProductDemo } from "@/components/marketing/product-demo";
import { Capabilities } from "@/components/marketing/capabilities";
import { PricingCards } from "@/components/marketing/pricing-cards";
import { UseCaseGrid } from "@/components/marketing/usecases";
import { getPlans } from "@/lib/presenterhq/plans.functions";
import { pageHead } from "@/lib/presenterhq/seo";
import socialCard from "@/assets/presenterhq_social_card.jpg.asset.json";
const socialImage = `https://presenterhq.com${socialCard.url}`;
export const plansQuery = queryOptions({
  queryKey: ["public-plans"],
  queryFn: () => getPlans(),
  staleTime: 60000,
});
export const Route = createFileRoute("/")({
  loader: ({ context }) => context.queryClient.ensureQueryData(plansQuery),
  head: () => {
    const head = pageHead(
      "Beyond the Presentation",
      "Transform strategies, proposals and ideas into immersive, narrated, interactive experiences with PresenterHQ.",
      "/",
    );
    return {
      ...head,
      meta: [
        ...head.meta,
        { property: "og:image", content: socialImage },
        { name: "twitter:image", content: socialImage },
      ],
    };
  },
  component: Index,
});
function Index() {
  const { data: plans } = useSuspenseQuery(plansQuery);
  return (
    <SiteLayout>
      <main>
        <section className="marketing-hero">
          <div className="site-container">
            <div className="hero-copy">
              <div className="eyebrow">
                <span className="eyebrow-dot" />
                The next generation of presentations
              </div>
              <h1>
                Stop Creating Slides.
                <br />
                <span>Start Creating Experiences.</span>
              </h1>
              <p>
                Transform your strategies, proposals and ideas into immersive,
                <br className="hidden sm:block" /> narrated, interactive experiences powered by
                artificial intelligence.
              </p>
              <div className="hero-cta">
                <Button variant="hero" size="lg" asChild>
                  <Link to="/examples">
                    <Play size={15} />
                    Explore the Experience
                  </Link>
                </Button>
                <Button variant="glass" size="lg" asChild>
                  <Link to="/auth" search={{ mode: "signup" }}>
                    Create a Presentation <ArrowRight />
                  </Link>
                </Button>
              </div>
              <div className="hero-note">Your ideas deserve more than a slide deck.</div>
            </div>
            <ProductDemo />
          </div>
        </section>
        <section className="capability-strip">
          <div className="site-container capability-strip-inner">
            <p>ONE PLATFORM. EVERY POSSIBILITY.</p>
            <span>
              <PanelsTopLeft />
              Create
            </span>
            <span>
              <AudioLines />
              Narrate
            </span>
            <span>
              <MousePointer2 />
              Engage
            </span>
            <span>
              <ListChecks />
              Execute
            </span>
          </div>
        </section>
        <section className="section">
          <div className="site-container">
            <div className="section-kicker">Beyond the ordinary</div>
            <h2 className="section-heading">A presentation is just the beginning.</h2>
            <p className="section-description">
              Not another slide builder. A new way to bring your thinking to life—and move it
              forward.
            </p>
            <Capabilities />
            <p className="mt-8 text-xs text-muted-foreground">
              The platform is in development. Account, workspace and draft management are available;
              Studio, Voice, interactivity and execution are planned next.
            </p>
          </div>
        </section>
        <section className="section section-muted">
          <div className="site-container">
            <div className="section-kicker">From idea to experience</div>
            <h2 className="section-heading">Start with a story. Build toward action.</h2>
            <div className="capability-grid">
              <article>
                <h3>01 / Create your space</h3>
                <p>
                  Create your organization and bring client projects into separate, private
                  workspaces.
                </p>
              </article>
              <article>
                <h3>02 / Shape your story</h3>
                <p>Create a presentation draft and define the purpose, audience and direction.</p>
              </article>
              <article>
                <h3>03 / Bring it to life</h3>
                <p>Next: build chapters, add professional narration and interactive content.</p>
              </article>
              <article>
                <h3>04 / Move it forward</h3>
                <p>Planned: share approved experiences, capture decisions and track outcomes.</p>
              </article>
            </div>
            <Button asChild variant="outline" className="mt-8">
              <Link to="/how-it-works">
                How PresenterHQ works <ArrowRight />
              </Link>
            </Button>
          </div>
        </section>
        <section className="section">
          <div className="site-container">
            <div className="section-kicker">Made for meaningful ideas</div>
            <h2 className="section-heading">Different stories. Extraordinary possibilities.</h2>
            <UseCaseGrid />
          </div>
        </section>
        <section className="section section-dark">
          <div className="site-container">
            <div className="section-kicker text-hero-muted">The next chapters</div>
            <div className="grid gap-12 md:grid-cols-2">
              <div>
                <h2 className="section-heading">Intelligence meets intention.</h2>
                <p className="section-description text-hero-muted">
                  Planned AI tools will help shape approved documents into chapter outlines,
                  summaries and narration scripts—with human review before publication.
                </p>
              </div>
              <div>
                <h2 className="section-heading">Understand the experience.</h2>
                <p className="section-description text-hero-muted">
                  PresenterHQ Insights is planned to show meaningful chapter engagement, narration
                  completion and audience decisions, with disclosed tracking and privacy controls.
                </p>
              </div>
            </div>
          </div>
        </section>
        <section className="section">
          <div className="site-container">
            <div className="section-kicker">Room to grow</div>
            <h2 className="section-heading">One creator. A whole agency. Your next chapter.</h2>
            <PricingCards plans={plans} />
          </div>
        </section>
        <section className="section section-muted">
          <div className="site-container">
            <h2 className="section-heading">A few things you might be wondering.</h2>
            <div className="faq-list">
              <details>
                <summary>How is PresenterHQ different from a slide deck?</summary>
                <p>
                  The planned experience is organized into chapters and flexible content blocks,
                  combining storytelling with narration, interactive data and audience
                  collaboration.
                </p>
              </details>
              <details>
                <summary>What can I do today?</summary>
                <p>
                  Create a verified account, organize private client workspaces, create presentation
                  drafts, upload media and invite collaborators. Chapter editing and publication are
                  scheduled for the next phase.
                </p>
              </details>
              <details>
                <summary>Can I use my own professional narration?</summary>
                <p>
                  Yes. The Voice module is being designed for externally produced audio. You can
                  already upload supported audio to your private media library; chapter assignment
                  comes in a later phase.
                </p>
              </details>
              <details>
                <summary>Is my client content public?</summary>
                <p>
                  No. Foundation presentations and media are private. Workspace access is restricted
                  to authorized members.
                </p>
              </details>
            </div>
          </div>
        </section>
        <section className="section">
          <div className="site-container flex flex-wrap items-center justify-between gap-8">
            <div>
              <div className="section-kicker">Beyond the Presentation.</div>
              <h2 className="section-heading">Your next great experience starts here.</h2>
            </div>
            <Button asChild size="lg">
              <Link to="/auth" search={{ mode: "signup" }}>
                Get started with PresenterHQ <ArrowRight />
              </Link>
            </Button>
          </div>
        </section>
      </main>
    </SiteLayout>
  );
}
