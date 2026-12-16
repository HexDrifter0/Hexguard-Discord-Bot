import { describe, expect, it } from "vitest";
import { buildCaption } from "../scripts/build-social-caption.mjs";

describe("buildCaption", () => {
  it("includes the release title and tag", () => {
    const caption = buildCaption({ title: "Security improvements", tag: "v0.2.0" });
    expect(caption).toContain("Security improvements");
    expect(caption).toContain("v0.2.0");
  });

  it("includes both languages and hashtags", () => {
    const caption = buildCaption({ title: "Release", tag: "v1.0.0", notes: "Better audits" });
    expect(caption).toContain("EN:");
    expect(caption).toContain("ES:");
    expect(caption).toContain("#Hexguard");
  });

  it("normalizes markdown and removes HTML", () => {
    const caption = buildCaption({ title: "  <b>Safe</b> release ", tag: "v1", notes: "- First item\n- Second item" });
    expect(caption).toContain("Safe release");
    expect(caption).not.toContain("<b>");
    expect(caption).toContain("First item");
  });

  it("uses a useful fallback for empty release metadata", () => {
    expect(buildCaption({ tag: "v1" })).toContain("Latest release");
  });
});
