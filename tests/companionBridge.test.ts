import { describe, expect, it } from "vitest";
import { reactionForAppOpen } from "@/services/companionBridge";

describe("reactionForAppOpen", () => {
  it("maps apps to a reaction that matches what the app actually does", () => {
    expect(reactionForAppOpen("books")).toBe("reading");
    expect(reactionForAppOpen("music")).toBe("listening-music");
    expect(reactionForAppOpen("planner")).toBe("working");
    expect(reactionForAppOpen("study")).toBe("studying");
  });

  it("falls back to a generic reaction for anything not explicitly mapped", () => {
    expect(reactionForAppOpen("stray-kids")).toBe("surprised");
  });
});
