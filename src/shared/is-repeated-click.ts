/**
 * Recognizes the second click of a double click. The track panel uses it in the buttons that
 * can appear under the pointer after a click on another one, so that they don't get it too.
 */

/** The keyboard also clicks buttons, but its clicks are never repeated ones. */
export function isRepeatedClick({ detail }: { detail: number }): boolean {
  return detail > 1;
}
