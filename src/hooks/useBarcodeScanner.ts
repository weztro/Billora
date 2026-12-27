"use client";

import { useEffect, useRef } from "react";

interface UseBarcodeScannerOptions {
  enabled?: boolean;
  prefix?: string;
  suffix?: "Enter" | "Tab" | "None";
  onScan: (barcode: string) => void;
  minLength?: number;
}

/**
 * Listens for rapid keyboard-wedge USB/wireless barcode scanner input
 * without interrupting normal typing in inputs or textareas.
 */
export function useBarcodeScanner({
  enabled = true,
  prefix = "",
  suffix = "Enter",
  onScan,
  minLength = 4,
}: UseBarcodeScannerOptions) {
  const bufferRef = useRef<string>("");
  const lastKeyTimeRef = useRef<number>(0);

  useEffect(() => {
    if (!enabled) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isInputFocused =
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT" ||
          target.isContentEditable);

      // Allow normal typing in form inputs unless it's specifically a barcode search box
      const isBarcodeInput = target?.dataset?.barcodeInput === "true";
      if (isInputFocused && !isBarcodeInput) {
        return;
      }

      const now = Date.now();
      const timeDiff = now - lastKeyTimeRef.current;
      lastKeyTimeRef.current = now;

      // Reset buffer if keys are typed slowly (> 80ms = human typing)
      if (timeDiff > 80 && !isBarcodeInput) {
        bufferRef.current = "";
      }

      const isEndKey =
        (suffix === "Enter" && e.key === "Enter") ||
        (suffix === "Tab" && e.key === "Tab");

      if (isEndKey) {
        let code = bufferRef.current.trim();
        bufferRef.current = "";
        if (prefix && code.startsWith(prefix)) {
          code = code.slice(prefix.length);
        }
        if (code.length >= minLength) {
          e.preventDefault();
          onScan(code);
        }
        return;
      }

      if (e.key.length === 1 && !e.ctrlKey && !e.altKey && !e.metaKey) {
        bufferRef.current += e.key;
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [enabled, prefix, suffix, onScan, minLength]);
}
