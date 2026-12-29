const TEXT_INPUT_TYPES = ["text", "search"];

/** Whether keys pressed there write text. */
export function isTypingText(target: EventTarget | null): boolean {
  return target instanceof HTMLInputElement && TEXT_INPUT_TYPES.includes(target.type);
}

/** Whether the control, marked with data-uses-arrow-keys, needs the arrows and Home for itself. */
export function usesArrowKeys(target: EventTarget | null): boolean {
  return target instanceof Element && target.closest("[data-uses-arrow-keys]") !== null;
}
