import { rgba, type RGB } from "./math";

interface Spark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  age: number;
  life: number;
  color: RGB;
  size: number;
}

export class Sparks {
  private items: Spark[] = [];

  get active(): boolean {
    return this.items.length > 0;
  }

  add(
    x: number,
    y: number,
    count: number,
    colors: readonly RGB[],
    opts: {
      angle: number;
      spread: number;
      speed: readonly [number, number];
      life: readonly [number, number];
    },
  ): void {
    for (let i = 0; i < count; i++) {
      const a = opts.angle + (Math.random() - 0.5) * opts.spread;
      const spd =
        opts.speed[0] + Math.random() * (opts.speed[1] - opts.speed[0]);
      const life =
        opts.life[0] + Math.random() * (opts.life[1] - opts.life[0]);
      const color = colors[Math.floor(Math.random() * colors.length)] ?? [
        255,
        255,
        255,
      ];
      this.items.push({
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        age: 0,
        life,
        color,
        size: 1.2 + Math.random() * 1.4,
      });
    }
  }

  step(context: CanvasRenderingContext2D, delta: number): void {
    if (!this.items.length) return;
    let write = 0;
    for (const s of this.items) {
      s.age += delta;
      if (s.age >= s.life) continue;
      s.x += s.vx * delta;
      s.y += s.vy * delta;
      s.vx *= 0.96;
      s.vy *= 0.96;
      const alpha = Math.max(0, 1 - s.age / s.life);
      context.fillStyle = rgba(s.color, alpha);
      context.fillRect(
        s.x - s.size / 2,
        s.y - s.size / 2,
        s.size,
        s.size,
      );
      this.items[write++] = s;
    }
    this.items.length = write;
  }
}
