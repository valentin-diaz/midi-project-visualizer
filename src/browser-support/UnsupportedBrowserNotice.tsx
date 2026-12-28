import { useState } from "react";
import { isSupportedDesktopBrowser, readUserAgentData } from "./supported-browser";

export function UnsupportedBrowserNotice() {
  const [isVisible, setIsVisible] = useState(() => !isSupportedDesktopBrowser(readUserAgentData()));

  if (!isVisible) {
    return null;
  }
  return (
    <div
      role="status"
      className="flex items-center justify-between gap-4 bg-warning-surface px-4 py-2 text-warning-content"
    >
      <p>This app might not work in your browser. Use Chrome or Edge on a computer.</p>
      <button
        type="button"
        className="cursor-pointer font-medium underline"
        onClick={() => setIsVisible(false)}
      >
        Dismiss
      </button>
    </div>
  );
}
