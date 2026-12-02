import { MonitorPlay } from "lucide-react";
export function Brand() {
  return (
    <span className="wordmark">
      <span className="wordmark-icon">
        <MonitorPlay size={29} strokeWidth={1.8} />
      </span>
      <span>
        Presenter<em>HQ</em>
      </span>
    </span>
  );
}
