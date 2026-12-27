/**
 * Counts the items whose value is at or below the limit, by binary search.
 * The items must already be sorted by that value, in ascending order.
 */
export function countSortedItemsUpTo<Item>(
  sortedItems: readonly Item[],
  limit: number,
  getValue: (item: Item) => number,
): number {
  let lowerIndex = 0;
  let upperIndex = sortedItems.length;
  while (lowerIndex < upperIndex) {
    const middleIndex = Math.floor((lowerIndex + upperIndex) / 2);
    if (getValue(sortedItems[middleIndex]) <= limit) {
      lowerIndex = middleIndex + 1;
    } else {
      upperIndex = middleIndex;
    }
  }
  return lowerIndex;
}
