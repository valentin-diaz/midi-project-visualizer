/**
 * Stops the second click of a double click from reaching what is under something that closes
 * with the first one. The menu of the track panel uses it: it closes over the tracks.
 */

/** As long as the slowest double click in most systems. */
const BLOCKED_MILLISECONDS = 500;
/** Small, so that a quick click on another control still works. */
const BLOCKED_SIZE_PIXELS = 16;

/** Call it while handling the first click. Clicks made with the keyboard need nothing. */
export function blockRepeatedClick({
  detail,
  clientX,
  clientY,
}: {
  detail: number;
  clientX: number;
  clientY: number;
}) {
  if (detail === 0) {
    return;
  }
  const shield = document.createElement("div");
  Object.assign(shield.style, {
    position: "fixed",
    left: `${clientX - BLOCKED_SIZE_PIXELS / 2}px`,
    top: `${clientY - BLOCKED_SIZE_PIXELS / 2}px`,
    width: `${BLOCKED_SIZE_PIXELS}px`,
    height: `${BLOCKED_SIZE_PIXELS}px`,
    zIndex: "2147483647",
    // An open menu turns the pointer off for the rest of the page.
    pointerEvents: "auto",
  });
  // Without this, the click would take the focus from the name of a new group.
  shield.addEventListener("mousedown", (event) => event.preventDefault());
  document.body.append(shield);
  window.setTimeout(() => shield.remove(), BLOCKED_MILLISECONDS);
}
