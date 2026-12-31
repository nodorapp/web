import { describe, expect, it } from "vitest";
import { translateClassificationLabel } from "./classification-labels";

// A tiny stand-in for react-i18next's t(): returns the key itself when
// unknown, the way i18next's own default missing-key behavior does —
// translateClassificationLabel relies on exactly that to detect a slug
// its catalog doesn't carry.
const catalog: Record<string, string> = {
  "observationClassificationDefaults.major": "Mayor",
};
function fakeT(key: string): string {
  return catalog[key] ?? key;
}

describe("translateClassificationLabel", () => {
  it("translates one of the platform's original classifications by slug", () => {
    expect(translateClassificationLabel({ label: "Major", slug: "major" }, fakeT)).toBe("Mayor");
  });

  it("shows the raw label unchanged for a classification with no slug (an organization's own)", () => {
    expect(translateClassificationLabel({ label: "Reparación urgente", slug: undefined }, fakeT)).toBe(
      "Reparación urgente",
    );
  });

  it("falls back to the raw label for a slug the catalog doesn't carry", () => {
    expect(translateClassificationLabel({ label: "Something New", slug: "something_new" }, fakeT)).toBe(
      "Something New",
    );
  });
});
