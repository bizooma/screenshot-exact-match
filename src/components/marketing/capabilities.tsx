import { PanelsTopLeft, AudioLines, ChartNoAxesCombined, Route } from "lucide-react";
const capabilities = [
  {
    title: "Create.",
    icon: PanelsTopLeft,
    text: "Give your ideas a home. Build beautiful, branded experiences with flexible chapters and content blocks.",
  },
  {
    title: "Narrate.",
    icon: AudioLines,
    text: "Give your story a voice. Add professional narration that brings every chapter to life.",
  },
  {
    title: "Engage.",
    icon: ChartNoAxesCombined,
    text: "Turn passive viewing into active participation with interactive data, scenarios and feedback.",
  },
  {
    title: "Execute.",
    icon: Route,
    text: "Go beyond the final chapter. Connect strategic decisions to initiatives and measurable progress.",
  },
];
export function Capabilities() {
  return (
    <div className="capability-grid">
      {capabilities.map(({ title, icon: Icon, text }) => (
        <article key={title}>
          <div className="capability-icon">
            <Icon size={21} />
          </div>
          <h3>{title}</h3>
          <p>{text}</p>
        </article>
      ))}
    </div>
  );
}
