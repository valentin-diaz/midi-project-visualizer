import { describe, expect, it } from "vitest";
import { countSortedItemsUpTo } from "./sorted-search";

describe("countSortedItemsUpTo", () => {
  const sortedNumbers = [1, 3, 3, 7];

  it.each([
    { limit: 0, expectedCount: 0 },
    { limit: 1, expectedCount: 1 },
    { limit: 3, expectedCount: 3 },
    { limit: 5, expectedCount: 3 },
    { limit: 9, expectedCount: 4 },
  ])("counts $expectedCount items up to $limit", ({ limit, expectedCount }) => {
    expect(countSortedItemsUpTo(sortedNumbers, limit, (value) => value)).toBe(expectedCount);
  });

  it("returns zero for an empty list", () => {
    expect(countSortedItemsUpTo([], 5, (value: number) => value)).toBe(0);
  });
});
