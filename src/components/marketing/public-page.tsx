import { SiteLayout } from "./site-layout";
import type { ReactNode } from "react";
export function PublicPage({
  title,
  description,
  children,
}: {
  title: string;
  description: string;
  children?: ReactNode;
}) {
  return (
    <SiteLayout>
      <main className="public-page">
        <div className="site-container">
          <div className="section-kicker">PresenterHQ / Beyond the Presentation.</div>
          <h1>{title}</h1>
          <p>{description}</p>
          {children}
        </div>
      </main>
    </SiteLayout>
  );
}
