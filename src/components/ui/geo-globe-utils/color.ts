import * as React from "react";
import type { RGB } from "./math";

function parseColorString(value: string): RGB {
  const ctx =
    typeof document !== "undefined"
      ? document.createElement("canvas").getContext("2d")
      : null;
  if (!ctx) return [128, 128, 128];

  ctx.fillStyle = "#000000";
  ctx.fillStyle = value;
  const normalized = ctx.fillStyle;

  if (normalized.startsWith("#")) {
    const hex = normalized.slice(1);
    const full =
      hex.length === 3
        ? hex
            .split("")
            .map((c) => c + c)
            .join("")
        : hex;
    const n = Number.parseInt(full.slice(0, 6), 16);
    if (Number.isFinite(n)) {
      return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
    }
  }

  const match = normalized.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/i);
  if (match) {
    return [Number(match[1]), Number(match[2]), Number(match[3])];
  }

  return [128, 128, 128];
}

export function usePalette<T extends readonly string[]>(
  rootRef: React.RefObject<HTMLElement | null>,
  tokens: T,
  onChange: () => void,
): React.RefObject<Record<T[number], RGB> | null> {
  const paletteRef = React.useRef<Record<T[number], RGB> | null>(null);
  const onChangeRef = React.useRef(onChange);
  onChangeRef.current = onChange;

  React.useEffect(() => {
    const root = rootRef.current;
    if (!root) return;

    const readPalette = () => {
      const probe = document.createElement("span");
      probe.style.position = "absolute";
      probe.style.visibility = "hidden";
      probe.style.pointerEvents = "none";
      root.appendChild(probe);

      const next = {} as Record<T[number], RGB>;
      for (const token of tokens) {
        probe.style.color = `var(${token})`;
        const computed = getComputedStyle(probe).color;
        next[token as T[number]] = parseColorString(computed);
      }
      root.removeChild(probe);
      paletteRef.current = next;
      onChangeRef.current();
    };

    readPalette();

    const observer = new MutationObserver(readPalette);
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["class", "style", "data-theme"],
    });
    observer.observe(root, {
      attributes: true,
      attributeFilter: ["class", "style"],
    });

    return () => observer.disconnect();
  }, [rootRef, tokens]);

  return paletteRef;
}
