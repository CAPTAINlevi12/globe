import * as React from "react";

export interface Spring {
  position: number;
  velocity: number;
}

export function prefersReducedMotion(): boolean {
  if (typeof window === "undefined") return false;
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

export function useReducedMotion(): boolean {
  const [reduced, setReduced] = React.useState(prefersReducedMotion);

  React.useEffect(() => {
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setReduced(media.matches);
    update();
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, []);

  return reduced;
}

export function springStep(
  spring: Spring,
  target: number,
  dt: number,
  stiffness: number,
  dampingRatio: number,
): void {
  const stepDt = Math.min(0.05, Math.max(0.001, dt));
  const damping = 2 * dampingRatio * Math.sqrt(stiffness);
  const force = -stiffness * (spring.position - target) - damping * spring.velocity;
  spring.velocity += force * stepDt;
  spring.position += spring.velocity * stepDt;
}

export function useLazyRef<T>(init: () => T): React.RefObject<T> {
  const ref = React.useRef<T | null>(null);
  if (ref.current === null) {
    ref.current = init();
  }
  return ref as React.RefObject<T>;
}

export function useInView(
  ref: React.RefObject<HTMLElement | null>,
  rootMargin = "0px",
): boolean {
  const [inView, setInView] = React.useState(true);

  React.useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (entry) setInView(entry.isIntersecting);
      },
      { rootMargin },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [ref, rootMargin]);

  return inView;
}

export function useInterval(
  callback: () => void,
  delayMs: number,
  enabled = true,
): void {
  const cbRef = React.useRef(callback);
  cbRef.current = callback;

  React.useEffect(() => {
    if (!enabled) return;
    const id = window.setInterval(() => cbRef.current(), delayMs);
    return () => window.clearInterval(id);
  }, [delayMs, enabled]);
}

export function useAnimationLoop(
  stageRef: React.RefObject<HTMLElement | null>,
  step: (time: number, delta: number) => boolean,
): { kick: () => void } {
  const stepRef = React.useRef(step);
  stepRef.current = step;
  const rafRef = React.useRef(0);
  const activeRef = React.useRef(false);
  const lastRef = React.useRef(0);
  const visibleRef = React.useRef(true);

  const tick = React.useCallback((now: number) => {
    rafRef.current = 0;
    if (!visibleRef.current) {
      activeRef.current = false;
      return;
    }
    const delta = lastRef.current ? Math.min(0.05, (now - lastRef.current) / 1000) : 0.016;
    lastRef.current = now;
    const keepGoing = stepRef.current(now, delta);
    if (keepGoing) {
      rafRef.current = requestAnimationFrame(tick);
    } else {
      activeRef.current = false;
    }
  }, []);

  const kick = React.useCallback(() => {
    if (activeRef.current || !visibleRef.current) return;
    activeRef.current = true;
    lastRef.current = performance.now();
    rafRef.current = requestAnimationFrame(tick);
  }, [tick]);

  React.useEffect(() => {
    const el = stageRef.current;
    if (!el || typeof IntersectionObserver === "undefined") {
      kick();
      return () => cancelAnimationFrame(rafRef.current);
    }
    const observer = new IntersectionObserver(
      (entries) => {
        visibleRef.current = entries[0]?.isIntersecting ?? true;
        if (visibleRef.current) kick();
      },
      { rootMargin: "120px" },
    );
    observer.observe(el);
    kick();
    return () => {
      observer.disconnect();
      cancelAnimationFrame(rafRef.current);
      activeRef.current = false;
    };
  }, [stageRef, kick]);

  return React.useMemo(() => ({ kick }), [kick]);
}
