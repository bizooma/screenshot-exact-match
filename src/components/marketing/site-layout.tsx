import { Link } from "@tanstack/react-router";
import type { ReactNode } from "react";
import { ArrowUpRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Brand } from "./brand";
export function SiteHeader() {
  return (
    <header className="site-container site-header">
      <Link to="/" aria-label="PresenterHQ home">
        <Brand />
      </Link>
      <nav className="site-nav" aria-label="Main navigation">
        <Link to="/features">Features</Link>
        <Link to="/how-it-works">How It Works</Link>
        <Link to="/use-cases">Use Cases</Link>
        <Link to="/examples">Examples</Link>
        <Link to="/pricing">Pricing</Link>
      </nav>
      <div className="site-actions">
        <Link to="/auth">Sign in</Link>
        <Button asChild>
          <Link to="/auth" search={{ mode: "signup" }}>
            Get started <ArrowUpRight />
          </Link>
        </Button>
      </div>
    </header>
  );
}
export function SiteFooter() {
  return (
    <footer className="site-footer">
      <div className="site-container">
        <div className="footer-top">
          <div>
            <Link to="/">
              <Brand />
            </Link>
            <p className="mt-3 text-xs text-muted-foreground">Beyond the Presentation.</p>
          </div>
          <nav className="footer-links" aria-label="Footer">
            <Link to="/about">About</Link>
            <Link to="/contact">Contact</Link>
            <Link to="/privacy">Privacy</Link>
            <Link to="/terms">Terms</Link>
            <Link to="/accessibility">Accessibility</Link>
          </nav>
        </div>
        <div className="footer-bottom">
          <span>© 2026 PresenterHQ. Created by Bizooma.</span>
          <span>Create. Narrate. Engage. Execute.</span>
        </div>
      </div>
    </footer>
  );
}
export function SiteLayout({ children }: { children: ReactNode }) {
  return (
    <>
      <SiteHeader />
      {children}
      <SiteFooter />
    </>
  );
}
