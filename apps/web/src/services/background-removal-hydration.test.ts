import { beforeEach, describe, expect, it, vi } from "vitest";
import type { BackgroundRemovalSettings, Project } from "@openreel/core";

const hoisted = vi.hoisted(() => {
  const state = { initialized: false };
  const engine = {
    isInitialized: vi.fn(() => state.initialized),
    initialize: vi.fn(async () => { state.initialized = true; }),
    setSettings: vi.fn(),
    clearSettings: vi.fn(),
    setBackgroundImage: vi.fn(async () => {}),
  };
  return { state, engine };
});

vi.mock("@openreel/core", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@openreel/core")>();
  return {
    ...actual,
    getBackgroundRemovalEngine: () => hoisted.engine,
    initializeBackgroundRemovalEngine: () => hoisted.engine,
  };
});

import { syncProjectBackgroundRemoval } from "./background-removal-hydration";

const transparent = {
  enabled: true,
  mode: "transparent" as const,
  blurAmount: 15,
  backgroundColor: "#00ff00",
  edgeBlur: 3,
  threshold: 0.7,
};

function projectWith(backgroundRemoval?: BackgroundRemovalSettings): Project {
  return {
    timeline: {
      tracks: [{ id: "track", clips: [{ id: "clip-a", ...(backgroundRemoval ? { backgroundRemoval } : {}) }] }],
    },
  } as unknown as Project;
}

beforeEach(() => {
  vi.clearAllMocks();
  hoisted.state.initialized = false;
});

describe("background removal project hydration", () => {
  it("pushes the persisted cutout into the engine and starts the model once", async () => {
    syncProjectBackgroundRemoval(projectWith(transparent));
    expect(hoisted.engine.setSettings).toHaveBeenCalledWith("clip-a", transparent);
    expect(hoisted.engine.initialize).toHaveBeenCalledTimes(1);

    await vi.waitFor(() => expect(hoisted.state.initialized).toBe(true));
    syncProjectBackgroundRemoval(projectWith(transparent));
    expect(hoisted.engine.initialize).toHaveBeenCalledTimes(1);
    expect(hoisted.engine.setSettings).toHaveBeenLastCalledWith("clip-a", transparent);
  });

  it("clears the engine cache when a cutout is removed (undo / project switch)", async () => {
    syncProjectBackgroundRemoval(projectWith(transparent));
    await vi.waitFor(() => expect(hoisted.state.initialized).toBe(true));
    hoisted.engine.clearSettings.mockClear();

    syncProjectBackgroundRemoval(projectWith());
    expect(hoisted.engine.clearSettings).toHaveBeenCalledWith("clip-a");
    expect(hoisted.engine.initialize).toHaveBeenCalledTimes(1);
  });

  it("loads the replacement background image once per URL after the model is ready", async () => {
    const image = { ...transparent, mode: "image" as const, backgroundImageUrl: "data:image/png;base64,AAA" };
    syncProjectBackgroundRemoval(projectWith(image));
    expect(hoisted.engine.setBackgroundImage).not.toHaveBeenCalled();
    await vi.waitFor(() => expect(hoisted.engine.setBackgroundImage).toHaveBeenCalledWith(image.backgroundImageUrl));
    expect(hoisted.engine.setBackgroundImage).toHaveBeenCalledTimes(1);

    syncProjectBackgroundRemoval(projectWith(image));
    expect(hoisted.engine.setBackgroundImage).toHaveBeenCalledTimes(1);

    const nextImage = { ...image, backgroundImageUrl: "data:image/png;base64,BBB" };
    syncProjectBackgroundRemoval(projectWith(nextImage));
    expect(hoisted.engine.setBackgroundImage).toHaveBeenLastCalledWith(nextImage.backgroundImageUrl);
    expect(hoisted.engine.setBackgroundImage).toHaveBeenCalledTimes(2);
  });

  it("does not start the model when the stored cutout is disabled", () => {
    const disabled = { ...transparent, enabled: false };
    syncProjectBackgroundRemoval(projectWith(disabled));
    expect(hoisted.engine.setSettings).toHaveBeenCalledWith("clip-a", disabled);
    expect(hoisted.engine.initialize).not.toHaveBeenCalled();
  });
});
