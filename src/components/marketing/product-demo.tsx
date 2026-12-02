import { useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Maximize,
  Volume2,
  Play,
  LockKeyhole,
  ChevronDown,
  CircleCheck,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Brand } from "./brand";
import city from "@/assets/presenter-city.asset.json";
const demoChapters = [
  {
    title: "The vision",
    heading: "The future,\nby design.",
    text: "A new perspective on the places we build, the ideas we share, and the possibilities ahead.",
    label: "A VISION FOR TOMORROW",
  },
  {
    title: "The opportunity",
    heading: "Make room\nfor possibility.",
    text: "Connect people, ideas and spaces. A shared ambition becomes the starting point for a better future.",
    label: "A NEW PERSPECTIVE",
  },
  {
    title: "Our approach",
    heading: "Ideas become\nexperiences.",
    text: "Bring the story together through thoughtful design, clear priorities and a common direction.",
    label: "FROM VISION TO ACTION",
  },
  {
    title: "The road ahead",
    heading: "Build what\ncomes next.",
    text: "Define the foundation. Bring the vision to life. Learn, adapt and move forward together.",
    label: "THE NEXT CHAPTER",
  },
];
export function ProductDemo() {
  const [index, setIndex] = useState(0);
  const chapter = demoChapters[index] ?? demoChapters[0];
  if (!chapter) return null;
  return (
    <div className="product-preview" id="product-demo">
      <div className="preview-top">
        <Brand />
        <span className="flex items-center gap-2 text-hero-muted">
          <LockKeyhole size={11} /> Illustrative product demo <ChevronDown size={12} />
        </span>
        <span className="flex items-center gap-1 text-primary">
          <CircleCheck size={11} /> Explore mode
        </span>
      </div>
      <div className="preview-body">
        <aside className="preview-outline">
          <p className="preview-outline-label">The experience</p>
          {demoChapters.map((item, i) => (
            <Button
              key={item.title}
              variant="ghost"
              className="chapter-option"
              data-active={index === i}
              onClick={() => setIndex(i)}
            >
              <span className="mr-1 text-[9px]">{String(i + 1).padStart(2, "0")}</span>
              {item.title}
            </Button>
          ))}
          <p className="mt-16 px-2 text-[9px] text-hero-muted">Four chapters. One shared vision.</p>
        </aside>
        <div className="preview-canvas">
          <img src={city.url} alt="Illustrative modern riverside architecture at dusk" />
          <div className="preview-content">
            <div className="eyebrow">
              <span className="eyebrow-dot" />
              {chapter.label}
            </div>
            <h2 className="whitespace-pre-line">{chapter.heading}</h2>
            <div className="preview-rule" />
            <p>{chapter.text}</p>
            <span className="mt-8 inline-flex items-center gap-2 text-[9px] text-hero-muted">
              DESIGNING TOMORROW <ArrowRight size={12} />
            </span>
          </div>
        </div>
      </div>
      <div className="preview-bottom">
        <Button
          variant="glass"
          size="icon"
          disabled
          title="No narration attached"
          aria-label="No narration attached"
        >
          <Play size={12} />
        </Button>
        <span>No narration attached</span>
        <div className="flex-1" />
        <Volume2 size={12} />
        <span>{String(index + 1).padStart(2, "0")} / 04</span>
        <Button
          variant="glass"
          size="icon"
          aria-label="Previous demo chapter"
          disabled={index === 0}
          onClick={() => setIndex(index - 1)}
        >
          <ArrowLeft />
        </Button>
        <Button
          variant="glass"
          size="icon"
          aria-label="Next demo chapter"
          disabled={index === 3}
          onClick={() => setIndex(index + 1)}
        >
          <ArrowRight />
        </Button>
        <Button
          variant="glass"
          size="icon"
          aria-label="Fullscreen demo"
          onClick={() => {
            const el = document.getElementById("product-demo");
            if (el) void el.requestFullscreen();
          }}
        >
          <Maximize />
        </Button>
      </div>
    </div>
  );
}
