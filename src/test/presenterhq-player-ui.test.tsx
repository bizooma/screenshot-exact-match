import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { BlockView, UnfinishedMediaContext } from "@/components/presentation/content-renderer";
import { createBlock } from "@/lib/presenterhq/block-registry";
import { playerChromeStyle } from "@/lib/presenterhq/player-ui";
import { contrastRatio } from "@/lib/presenterhq/studio-schema";

const custom = (styles: ReturnType<typeof playerChromeStyle>, key: string) => String((styles as Record<string, unknown>)[key]);

describe("accessible player chrome", () => {
  it("does not use a dark brand primary as text on a dark background", () => {
    const background = "#0B1E2D";
    const styles = playerChromeStyle({ theme: "dark", background, primary: "#233B4D", text: "#F5F8FC" });
    expect(custom(styles, "--player-ui-accent")).not.toBe("#233B4D");
    expect(contrastRatio(custom(styles, "--player-ui-accent"), background)).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(custom(styles, "--player-ui-text"), background)).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(custom(styles, "--player-ui-muted"), background)).toBeGreaterThanOrEqual(4.5);
  });

  it("repairs light primary and text colors on a light background", () => {
    const background = "#FFFFFF";
    const styles = playerChromeStyle({ theme: "light", background, primary: "#F5F8FC", text: "#EEEEEE" });
    expect(contrastRatio(custom(styles, "--player-ui-accent"), background)).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(custom(styles, "--player-ui-text"), background)).toBeGreaterThanOrEqual(4.5);
  });

  it("keeps an already accessible brand accent", () => {
    const styles = playerChromeStyle({ theme: "dark", background: "#0B1E2D", primary: "#14D8B8" });
    expect(custom(styles, "--player-ui-accent")).toBe("#14D8B8");
  });
});

describe("unfinished preview media", () => {
  it("retains unresolved media in Studio by default", () => {
    const { container } = render(<BlockView block={createBlock("image")} />);
    expect(container.querySelector(".presentation-media-placeholder")).toBeInTheDocument();
  });

  it("hides an unresolved optional image in clean preview mode", () => {
    const { container } = render(
      <UnfinishedMediaContext value={{ hideOptional: true, requiredBlockIds: new Set() }}>
        <BlockView block={createBlock("image")} />
      </UnfinishedMediaContext>,
    );
    expect(container.querySelector(".presentation-media-placeholder")).not.toBeInTheDocument();
    expect(container.querySelector("[data-block-type='image']")).not.toBeInTheDocument();
  });

  it("retains a required unresolved image as a production warning", () => {
    const block = createBlock("image");
    const { container } = render(
      <UnfinishedMediaContext value={{ hideOptional: true, requiredBlockIds: new Set([block.id]) }}>
        <BlockView block={block} />
      </UnfinishedMediaContext>,
    );
    expect(container.querySelector(".presentation-media-placeholder")).toBeInTheDocument();
  });

  it("shows optional media when the creator enables unfinished assets", () => {
    const { container } = render(
      <UnfinishedMediaContext value={{ hideOptional: false, requiredBlockIds: new Set() }}>
        <BlockView block={createBlock("video")} />
      </UnfinishedMediaContext>,
    );
    expect(container.querySelector(".presentation-media-placeholder")).toBeInTheDocument();
  });
});
