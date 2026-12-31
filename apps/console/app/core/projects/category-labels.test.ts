import { describe, expect, it } from "vitest";
import { translateCategoryLabel } from "./category-labels";

// A tiny stand-in for react-i18next's t(): returns the key itself when
// unknown, the way i18next's own default missing-key behavior does —
// translateCategoryLabel relies on exactly that to detect a slug its
// catalog doesn't carry.
const catalog: Record<string, string> = {
  "projectCategoryDefaults.construction": "Construcción",
};
function fakeT(key: string): string {
  return catalog[key] ?? key;
}

describe("translateCategoryLabel", () => {
  it("translates one of the platform's original categories by slug", () => {
    expect(translateCategoryLabel({ label: "Construction", slug: "construction" }, fakeT)).toBe(
      "Construcción",
    );
  });

  it("shows the raw label unchanged for a category with no slug (an organization's own)", () => {
    expect(translateCategoryLabel({ label: "Torre personalizada", slug: undefined }, fakeT)).toBe(
      "Torre personalizada",
    );
  });

  it("falls back to the raw label for a slug the catalog doesn't carry", () => {
    expect(translateCategoryLabel({ label: "Something New", slug: "something_new" }, fakeT)).toBe(
      "Something New",
    );
  });
});
