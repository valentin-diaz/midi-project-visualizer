/** Checks that a lack of space is told apart from any other problem when saving. */

import { expect, it } from "vitest";
import { findSaveFailure } from "./save-failure";

const storageFullError = new DOMException("", "QuotaExceededError");

it.each([
  ["the error of the browser", storageFullError, "storage-full"],
  [
    "the same error inside another",
    Object.assign(new Error(), { inner: storageFullError }),
    "storage-full",
  ],
  ["another error", new Error("Closed"), "unknown"],
  ["something that is not an error", undefined, "unknown"],
])("recognizes %s", (_, error, failure) => {
  expect(findSaveFailure(error)).toBe(failure);
});
