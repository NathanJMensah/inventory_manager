import { useEffect, useRef } from "react";

// USB/Bluetooth scanners act like a keyboard: they type the code very fast, then press Enter.
// This catches that burst anywhere on the page, so a scan works without clicking the search
// box first. Typing inside an input is left alone (the search box handles its own Enter).
const MAX_GAP_MS = 50; // slower than this is a human typing, not a scanner
const MIN_LENGTH = 6;

export function useBarcodeScanner(onScan: (code: string) => void, enabled = true) {
  const callback = useRef(onScan);
  useEffect(() => {
    callback.current = onScan;
  });

  useEffect(() => {
    if (!enabled) return;
    let buffer = "";
    let last = 0;

    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement | null;
      if (el && (el.tagName === "INPUT" || el.tagName === "TEXTAREA" || el.isContentEditable)) return;
      if (e.ctrlKey || e.metaKey || e.altKey) return;

      const now = Date.now();
      if (now - last > MAX_GAP_MS) buffer = "";
      last = now;

      if (e.key === "Enter") {
        if (buffer.length >= MIN_LENGTH) callback.current(buffer);
        buffer = "";
      } else if (e.key.length === 1) {
        buffer += e.key;
      }
    };

    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [enabled]);
}
