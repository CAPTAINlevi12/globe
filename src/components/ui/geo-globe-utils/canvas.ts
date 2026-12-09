import * as React from "react";

export interface CanvasSurface {
  context: CanvasRenderingContext2D;
  width: number;
  height: number;
  dpr: number;
}

export function useCanvas(
  canvasRef: React.RefObject<HTMLCanvasElement | null>,
  onResize: () => void,
  options: { maxDpr?: number } = {},
): React.RefObject<CanvasSurface | null> {
  const surfaceRef = React.useRef<CanvasSurface | null>(null);
  const onResizeRef = React.useRef(onResize);
  onResizeRef.current = onResize;
  const maxDpr = options.maxDpr ?? 2;

  React.useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const context = canvas.getContext("2d");
    if (!context) return;

    const updateSize = () => {
      const rect = canvas.getBoundingClientRect();
      const width = Math.max(0, rect.width);
      const height = Math.max(0, rect.height);
      const dpr = Math.min(window.devicePixelRatio || 1, maxDpr);

      const pixelW = Math.max(1, Math.round(width * dpr));
      const pixelH = Math.max(1, Math.round(height * dpr));
      if (canvas.width !== pixelW || canvas.height !== pixelH) {
        canvas.width = pixelW;
        canvas.height = pixelH;
      }

      context.setTransform(dpr, 0, 0, dpr, 0, 0);
      surfaceRef.current = { context, width, height, dpr };
      onResizeRef.current();
    };

    updateSize();
    const observer = new ResizeObserver(updateSize);
    observer.observe(canvas);
    window.addEventListener("resize", updateSize);

    return () => {
      observer.disconnect();
      window.removeEventListener("resize", updateSize);
    };
  }, [canvasRef, maxDpr]);

  return surfaceRef;
}
