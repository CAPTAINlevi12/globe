import * as React from "react";
import { feature } from "topojson-client";
import landAtlas from "world-atlas/land-110m.json";
import { clamp, mixRgb, rgba, smoothstep, type RGB } from "./math";
import { springStep, type Spring } from "./motion";

export const DEG = Math.PI / 180;

export interface LatLon {
  readonly lat: number;
  readonly lon: number;
}

export type Vec3 = readonly [number, number, number];

export interface ScreenPoint {
  x: number;
  y: number;
  z: number;
}

export interface GlobeView {
  cx: number;
  cy: number;
  radius: number;
  rotation: Float64Array;
}

export interface GlobeMotion {
  lon: number;
  lat: number;
  zoom: number;
  velLon: number;
  velLat: number;
  autoRotate: number;
  idleTime: number;
  dragging: boolean;
  target: { lon: number; lat: number; zoom?: number } | null;
  stiffness: number;
  damping: number;
  latLimit: number;
}

export interface SphereLattice {
  readonly count: number;
  readonly xyz: Float32Array;
  readonly jitter: Float32Array;
}

export interface DotBatch {
  add(x: number, y: number, radius: number, tone: number, alpha: number): void;
  flush(context: CanvasRenderingContext2D): void;
}

export interface ArcLengthTable {
  readonly count: number;
  readonly xs: Float32Array;
  readonly ys: Float32Array;
  readonly distances: Float32Array;
  length: number;
}

export interface LabelAnchor {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
  readonly priority: number;
  readonly gap?: number;
}

export interface LabelPlacement {
  readonly side: "right" | "left" | "top" | "bottom";
  readonly visible: boolean;
}

export interface GeoInk {
  readonly dark: boolean;
  readonly card: RGB;
  readonly foreground: RGB;
  readonly border: RGB;
  readonly accent: RGB;
  readonly landStrong: RGB;
  readonly coast: RGB;
  readonly hot: RGB;
  readonly info: RGB;
  readonly success: RGB;
  readonly warning: RGB;
  readonly destructive: RGB;
}

export const GEO_TOKENS = [
  "--card",
  "--foreground",
  "--border",
  "--lumesec",
  "--lumesec-info",
  "--lumesec-success",
  "--lumesec-warning",
  "--destructive",
  "--lumesec-glint",
] as const;

export function geoInk(colors: Record<string, RGB>): GeoInk {
  const card = colors["--card"] ?? [14, 14, 20];
  const foreground = colors["--foreground"] ?? [250, 250, 250];
  const border = colors["--border"] ?? [39, 39, 47];
  const accent = colors["--lumesec"] ?? [134, 84, 251];
  const info = colors["--lumesec-info"] ?? [74, 184, 232];
  const success = colors["--lumesec-success"] ?? [0, 199, 88];
  const warning = colors["--lumesec-warning"] ?? [238, 177, 84];
  const destructive = colors["--destructive"] ?? [248, 113, 113];
  const glint = colors["--lumesec-glint"] ?? [255, 255, 255];

  const luminance =
    (0.2126 * card[0] + 0.7152 * card[1] + 0.0722 * card[2]) / 255;
  const dark = luminance < 0.5;

  return {
    dark,
    card,
    foreground,
    border,
    accent,
    landStrong: mixRgb(card, foreground, dark ? 0.36 : 0.42),
    coast: mixRgb(card, foreground, dark ? 0.65 : 0.55),
    hot: dark ? glint : mixRgb(accent, [15, 15, 30], 0.45),
    info,
    success,
    warning,
    destructive,
  };
}

export function toneColor(
  ink: GeoInk,
  tone: "accent" | "info" | "success" | "warning" | "destructive",
): RGB {
  switch (tone) {
    case "info":
      return ink.info;
    case "success":
      return ink.success;
    case "warning":
      return ink.warning;
    case "destructive":
      return ink.destructive;
    default:
      return ink.accent;
  }
}

export function isValidLatLon(p: unknown): p is LatLon {
  return (
    Boolean(p) &&
    typeof (p as LatLon).lat === "number" &&
    typeof (p as LatLon).lon === "number" &&
    Number.isFinite((p as LatLon).lat) &&
    Number.isFinite((p as LatLon).lon) &&
    (p as LatLon).lat >= -90 &&
    (p as LatLon).lat <= 90
  );
}

export function wrapLongitude(lon: number): number {
  let wrapped = ((lon + 180) % 360 + 360) % 360 - 180;
  if (wrapped === -180 && lon > 0) wrapped = 180;
  return wrapped;
}

export function angleDelta(from: number, to: number): number {
  return wrapLongitude(to - from);
}

export function centralAngle(a: LatLon, b: LatLon): number {
  const lat1 = a.lat * DEG;
  const lat2 = b.lat * DEG;
  const dLat = lat2 - lat1;
  const dLon = angleDelta(a.lon, b.lon) * DEG;
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLon / 2) ** 2;
  return 2 * Math.asin(Math.min(1, Math.sqrt(h)));
}

export function latLonToVector(lat: number, lon: number): Vec3 {
  const phi = lat * DEG;
  const lambda = lon * DEG;
  const cosPhi = Math.cos(phi);
  return [
    cosPhi * Math.sin(lambda),
    Math.sin(phi),
    cosPhi * Math.cos(lambda),
  ];
}

export function createScreenPoint(): ScreenPoint {
  return { x: 0, y: 0, z: 0 };
}

export function rotationFromView(
  lon: number,
  lat: number,
  out: Float64Array = new Float64Array(9),
): Float64Array {
  const lambda = lon * DEG;
  const phi = lat * DEG;
  const cosLon = Math.cos(lambda);
  const sinLon = Math.sin(lambda);
  const cosLat = Math.cos(phi);
  const sinLat = Math.sin(phi);

  out[0] = cosLon;
  out[1] = 0;
  out[2] = -sinLon;

  out[3] = -sinLat * sinLon;
  out[4] = cosLat;
  out[5] = -sinLat * cosLon;

  out[6] = cosLat * sinLon;
  out[7] = sinLat;
  out[8] = cosLat * cosLon;

  return out;
}

export function projectLatLonGlobe(
  view: GlobeView,
  lat: number,
  lon: number,
  out: ScreenPoint,
): boolean {
  const phi = lat * DEG;
  const lambda = lon * DEG;
  const cosPhi = Math.cos(phi);
  const x = cosPhi * Math.sin(lambda);
  const y = Math.sin(phi);
  const z = cosPhi * Math.cos(lambda);
  const m = view.rotation;

  const vx = m[0] * x + m[1] * y + m[2] * z;
  const vy = m[3] * x + m[4] * y + m[5] * z;
  const vz = m[6] * x + m[7] * y + m[8] * z;

  out.x = view.cx + vx * view.radius;
  out.y = view.cy - vy * view.radius;
  out.z = vz;
  return vz > 0;
}

export function isOccluded(vx: number, vy: number, vz: number): boolean {
  return vz < 0 && vx * vx + vy * vy < 1;
}

export function graticuleSvgPath({
  size,
  centerLon,
  centerLat,
  step = 30,
}: {
  size: number;
  centerLon: number;
  centerLat: number;
  step?: number;
}): string {
  const view: GlobeView = {
    cx: size / 2,
    cy: size / 2,
    radius: size / 2,
    rotation: rotationFromView(centerLon, centerLat),
  };
  const pt = createScreenPoint();
  const parts: string[] = [];

  for (let lat = -60; lat <= 60; lat += step) {
    let drawing = false;
    for (let lon = -180; lon <= 180; lon += 6) {
      const visible = projectLatLonGlobe(view, lat, lon, pt);
      if (visible) {
        parts.push(
          `${drawing ? "L" : "M"}${pt.x.toFixed(1)},${pt.y.toFixed(1)}`,
        );
        drawing = true;
      } else {
        drawing = false;
      }
    }
  }

  for (let lon = -180; lon < 180; lon += step) {
    let drawing = false;
    for (let lat = -84; lat <= 84; lat += 6) {
      const visible = projectLatLonGlobe(view, lat, lon, pt);
      if (visible) {
        parts.push(
          `${drawing ? "L" : "M"}${pt.x.toFixed(1)},${pt.y.toFixed(1)}`,
        );
        drawing = true;
      } else {
        drawing = false;
      }
    }
  }

  return parts.join("");
}

/* World Atlas Land Mask & Coastline Rings --------------------------------------------------------------- */

const MASK_W = 720;
const MASK_H = 360;
let cachedLandMask: Uint8Array | null = null;
let cachedCoastRings: Float32Array[] | null = null;

type Ring = number[][];

function extractLandRings(): Ring[] {
  const topo = landAtlas as unknown as Parameters<typeof feature>[0] & {
    objects: { land: Parameters<typeof feature>[1] };
  };
  const geojson = feature(topo, topo.objects.land) as unknown as {
    type: string;
    geometry?: { type: string; coordinates: unknown };
    features?: Array<{ geometry: { type: string; coordinates: unknown } }>;
  };

  const rings: Ring[] = [];
  const pushGeometry = (geom: { type: string; coordinates: unknown } | undefined) => {
    if (!geom) return;
    if (geom.type === "Polygon") {
      const coords = geom.coordinates as Ring[];
      if (coords[0]) rings.push(coords[0]);
    } else if (geom.type === "MultiPolygon") {
      const polys = geom.coordinates as Ring[][];
      for (const poly of polys) {
        if (poly[0]) rings.push(poly[0]);
      }
    } else if (geom.type === "GeometryCollection") {
      const gc = geom as unknown as {
        geometries: Array<{ type: string; coordinates: unknown }>;
      };
      for (const g of gc.geometries) pushGeometry(g);
    }
  };

  if (geojson.type === "FeatureCollection" && geojson.features) {
    for (const f of geojson.features) pushGeometry(f.geometry);
  } else if (geojson.type === "Feature") {
    pushGeometry(geojson.geometry);
  } else {
    pushGeometry(geojson as unknown as { type: string; coordinates: unknown });
  }
  return rings;
}

function getLandData(): { mask: Uint8Array; coastRings: Float32Array[] } {
  if (cachedLandMask && cachedCoastRings) {
    return { mask: cachedLandMask, coastRings: cachedCoastRings };
  }

  const rings = extractLandRings();
  const mask = new Uint8Array(MASK_W * MASK_H);
  const coastRings: Float32Array[] = [];

  for (const ring of rings) {
    const vecs = new Float32Array(ring.length * 3);
    for (let i = 0; i < ring.length; i++) {
      const lon = ring[i][0];
      const lat = ring[i][1];
      const v = latLonToVector(lat, lon);
      vecs[i * 3] = v[0];
      vecs[i * 3 + 1] = v[1];
      vecs[i * 3 + 2] = v[2];
    }
    coastRings.push(vecs);
  }

  // Rasterize rings into 0.5-deg equirectangular land mask using scanline intersections
  for (let row = 0; row < MASK_H; row++) {
    const lat = 90 - (row + 0.5) * (180 / MASK_H);
    const xs: number[] = [];

    for (const ring of rings) {
      for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
        const x1 = ring[j][0];
        const y1 = ring[j][1];
        const x2 = ring[i][0];
        const y2 = ring[i][1];

        if ((y1 <= lat && y2 > lat) || (y2 <= lat && y1 > lat)) {
          if (Math.abs(x2 - x1) > 180) continue;
          const t = (lat - y1) / (y2 - y1);
          xs.push(x1 + t * (x2 - x1));
        }
      }
    }

    xs.sort((a, b) => a - b);
    for (let k = 0; k + 1 < xs.length; k += 2) {
      const startCol = Math.max(0, Math.floor(((xs[k] + 180) / 360) * MASK_W));
      const endCol = Math.min(
        MASK_W - 1,
        Math.ceil(((xs[k + 1] + 180) / 360) * MASK_W),
      );
      for (let col = startCol; col <= endCol; col++) {
        mask[row * MASK_W + col] ^= 1;
      }
    }
  }

  cachedLandMask = mask;
  cachedCoastRings = coastRings;
  return { mask, coastRings };
}

function isLand(lat: number, lon: number, mask: Uint8Array): boolean {
  const row = clamp(Math.floor(((90 - lat) / 180) * MASK_H), 0, MASK_H - 1);
  const col = clamp(
    Math.floor(((wrapLongitude(lon) + 180) / 360) * MASK_W),
    0,
    MASK_W - 1,
  );
  return mask[row * MASK_W + col] === 1;
}

export function spacingForRadius(radius: number, pitch: number): number {
  if (radius <= 0) return 2.5;
  return clamp((pitch / radius) / DEG, 0.9, 4.5);
}

export function sphereLattice({
  spacingDeg,
  landOnly = true,
}: {
  spacingDeg: number;
  method?: "rows" | "fibonacci";
  landOnly?: boolean;
}): SphereLattice {
  const { mask } = getLandData();
  const stepLat = Math.max(0.8, spacingDeg);
  const points: number[] = [];
  const jitters: number[] = [];

  for (let lat = -84; lat <= 84; lat += stepLat) {
    const cosLat = Math.max(0.15, Math.cos(lat * DEG));
    const stepLon = stepLat / cosLat;
    for (let lon = -180; lon < 180; lon += stepLon) {
      if (landOnly && !isLand(lat, lon, mask)) continue;
      const v = latLonToVector(lat, lon);
      points.push(v[0], v[1], v[2]);
      const h = Math.sin(lat * 12.9898 + lon * 78.233) * 43758.5453;
      jitters.push(h - Math.floor(h));
    }
  }

  return {
    count: points.length / 3,
    xyz: new Float32Array(points),
    jitter: new Float32Array(jitters),
  };
}

export function traceGlobeCoastlines(
  context: CanvasRenderingContext2D,
  view: GlobeView,
): void {
  const { coastRings } = getLandData();
  const m = view.rotation;
  const { cx, cy, radius } = view;

  for (const ring of coastRings) {
    const len = ring.length / 3;
    let penDown = false;
    for (let i = 0; i < len; i++) {
      const x = ring[i * 3];
      const y = ring[i * 3 + 1];
      const z = ring[i * 3 + 2];
      const vz = m[6] * x + m[7] * y + m[8] * z;
      if (vz > 0.02) {
        const sx = cx + (m[0] * x + m[1] * y + m[2] * z) * radius;
        const sy = cy - (m[3] * x + m[4] * y + m[5] * z) * radius;
        if (penDown) {
          context.lineTo(sx, sy);
        } else {
          context.moveTo(sx, sy);
          penDown = true;
        }
      } else {
        penDown = false;
      }
    }
  }
}

/* Dot Batching ------------------------------------------------------------------------------------------- */

export function createDotBatch(
  capacity: number,
  palette: readonly RGB[],
  options: { tones?: number; levels?: number } = {},
): DotBatch {
  const toneBuckets = Math.max(1, options.tones ?? 12);
  const alphaLevels = Math.max(1, options.levels ?? 12);
  const bucketCount = toneBuckets * alphaLevels;

  const xs = new Float32Array(capacity);
  const ys = new Float32Array(capacity);
  const rs = new Float32Array(capacity);
  const buckets = new Uint16Array(capacity);
  const counts = new Uint32Array(bucketCount);
  let total = 0;

  const styles = new Array<string>(bucketCount);
  for (let t = 0; t < toneBuckets; t++) {
    const tf = toneBuckets === 1 ? 0 : t / (toneBuckets - 1);
    let color: RGB = palette[0] ?? [255, 255, 255];
    if (palette.length >= 2) {
      const scaled = tf * (palette.length - 1);
      const idx = Math.min(palette.length - 2, Math.floor(scaled));
      color = mixRgb(palette[idx], palette[idx + 1], scaled - idx);
    }
    for (let a = 0; a < alphaLevels; a++) {
      const af = (a + 1) / alphaLevels;
      styles[t * alphaLevels + a] = rgba(color, af);
    }
  }

  return {
    add(x: number, y: number, radius: number, tone: number, alpha: number) {
      if (total >= capacity || alpha <= 0.01) return;
      const tIdx = Math.min(
        toneBuckets - 1,
        Math.max(0, Math.round(clamp(tone, 0, 1) * (toneBuckets - 1))),
      );
      const aIdx = Math.min(
        alphaLevels - 1,
        Math.max(0, Math.round(clamp(alpha, 0, 1) * alphaLevels) - 1),
      );
      const bucket = tIdx * alphaLevels + aIdx;
      xs[total] = x;
      ys[total] = y;
      rs[total] = radius;
      buckets[total] = bucket;
      counts[bucket]++;
      total++;
    },
    flush(context: CanvasRenderingContext2D) {
      if (total === 0) return;
      for (let b = 0; b < bucketCount; b++) {
        if (counts[b] === 0) continue;
        context.fillStyle = styles[b];
        context.beginPath();
        for (let i = 0; i < total; i++) {
          if (buckets[i] !== b) continue;
          const r = rs[i];
          const d = r * 2;
          context.rect(xs[i] - r, ys[i] - r, d, d);
        }
        context.fill();
        counts[b] = 0;
      }
      total = 0;
    },
  };
}

/* Great-Circle Arcs & Ripples ----------------------------------------------------------------------------- */

export function arcLift(angle: number, factor: number): number {
  return clamp(Math.sin(angle * 0.5) * factor, 0.08, 0.65);
}

export function globeArc(
  from: LatLon,
  to: LatLon,
  { segments, lift }: { segments: number; lift: number },
): Float32Array {
  const a = latLonToVector(from.lat, from.lon);
  const b = latLonToVector(to.lat, to.lon);
  const dot = clamp(a[0] * b[0] + a[1] * b[1] + a[2] * b[2], -1, 1);
  const omega = Math.acos(dot);
  const sinOmega = Math.sin(omega);
  const samples = new Float32Array((segments + 1) * 3);

  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    let x: number;
    let y: number;
    let z: number;

    if (sinOmega < 1e-4) {
      x = a[0] + (b[0] - a[0]) * t;
      y = a[1] + (b[1] - a[1]) * t;
      z = a[2] + (b[2] - a[2]) * t;
      const len = Math.hypot(x, y, z) || 1;
      x /= len;
      y /= len;
      z /= len;
    } else {
      const k1 = Math.sin((1 - t) * omega) / sinOmega;
      const k2 = Math.sin(t * omega) / sinOmega;
      x = a[0] * k1 + b[0] * k2;
      y = a[1] * k1 + b[1] * k2;
      z = a[2] * k1 + b[2] * k2;
    }

    const r = 1 + Math.sin(Math.PI * t) * lift;
    samples[i * 3] = x * r;
    samples[i * 3 + 1] = y * r;
    samples[i * 3 + 2] = z * r;
  }

  return samples;
}

export function buildArcLength(
  xs: Float32Array,
  ys: Float32Array,
  count: number,
  reuse?: ArcLengthTable,
): ArcLengthTable {
  const table: ArcLengthTable = reuse ?? {
    count,
    xs,
    ys,
    distances: new Float32Array(count),
    length: 0,
  };
  let acc = 0;
  table.distances[0] = 0;
  for (let i = 1; i < count; i++) {
    acc += Math.hypot(xs[i] - xs[i - 1], ys[i] - ys[i - 1]);
    table.distances[i] = acc;
  }
  table.length = acc;
  return table;
}

export function pointAtDistance(
  table: ArcLengthTable,
  s: number,
  out: { x: number; y: number; angle?: number },
): void {
  const { count, xs, ys, distances, length } = table;
  if (count === 0) return;
  if (s <= 0 || length <= 0) {
    out.x = xs[0];
    out.y = ys[0];
    return;
  }
  if (s >= length) {
    out.x = xs[count - 1];
    out.y = ys[count - 1];
    return;
  }
  let low = 0;
  let high = count - 2;
  while (low < high) {
    const mid = (low + high + 1) >> 1;
    if (distances[mid] <= s) low = mid;
    else high = mid - 1;
  }
  const d0 = distances[low];
  const d1 = distances[low + 1];
  const span = d1 - d0;
  const t = span > 1e-6 ? (s - d0) / span : 0;
  out.x = xs[low] + (xs[low + 1] - xs[low]) * t;
  out.y = ys[low] + (ys[low + 1] - ys[low]) * t;
}

export function forEachDot(
  table: ArcLengthTable,
  spacing: number,
  start: number,
  end: number,
  visit: (x: number, y: number, s: number) => void,
): void {
  if (end <= start || spacing <= 0) return;
  const point = { x: 0, y: 0 };
  const first = Math.ceil(start / spacing) * spacing;
  for (let s = first; s <= end; s += spacing) {
    pointAtDistance(table, s, point);
    visit(point.x, point.y, s);
  }
}

export function ringFront(
  distance: number,
  radius: number,
  width: number,
  jitter: number,
  jitterAmp: number,
): number {
  const noisyRadius = radius + (jitter - 0.5) * jitterAmp;
  const delta = Math.abs(distance - noisyRadius);
  if (delta >= width) return 0;
  return 1 - smoothstep(0, width, delta);
}

export function cubicBezier(
  x1: number,
  y1: number,
  x2: number,
  y2: number,
): (t: number) => number {
  const sampleX = (t: number) =>
    3 * (1 - t) * (1 - t) * t * x1 + 3 * (1 - t) * t * t * x2 + t * t * t;
  const sampleY = (t: number) =>
    3 * (1 - t) * (1 - t) * t * y1 + 3 * (1 - t) * t * t * y2 + t * t * t;
  return (x: number) => {
    if (x <= 0) return 0;
    if (x >= 1) return 1;
    let lo = 0;
    let hi = 1;
    for (let i = 0; i < 12; i++) {
      const mid = (lo + hi) * 0.5;
      if (sampleX(mid) < x) lo = mid;
      else hi = mid;
    }
    return sampleY((lo + hi) * 0.5);
  };
}

/* Globe Camera Motion & Drag ------------------------------------------------------------------------------ */

export function createGlobeMotion(options: {
  lon: number;
  lat: number;
  stiffness?: number;
  damping?: number;
  latLimit?: number;
}): GlobeMotion {
  return {
    lon: options.lon,
    lat: options.lat,
    zoom: 1,
    velLon: 0,
    velLat: 0,
    autoRotate: 0,
    idleTime: 0,
    dragging: false,
    target: null,
    stiffness: options.stiffness ?? 120,
    damping: options.damping ?? 0.85,
    latLimit: options.latLimit ?? 35,
  };
}

export function flyTo(
  motion: GlobeMotion,
  target: LatLon,
  zoom?: number,
): void {
  motion.target = {
    lon: wrapLongitude(target.lon),
    lat: clamp(target.lat, -motion.latLimit, motion.latLimit),
    zoom,
  };
  motion.idleTime = 0;
}

export function nudgeGlobe(
  motion: GlobeMotion,
  dLon: number,
  dLat: number,
  dZoom = 0,
): void {
  motion.target = null;
  motion.idleTime = 0;
  motion.lon = wrapLongitude(motion.lon + dLon);
  motion.lat = clamp(motion.lat + dLat, -motion.latLimit, motion.latLimit);
  if (dZoom !== 0) {
    motion.zoom = clamp(motion.zoom + dZoom, 0.7, 2.2);
  }
}

export function stepGlobeMotion(
  motion: GlobeMotion,
  delta: number,
  reduced: boolean,
): boolean {
  if (motion.dragging) {
    motion.idleTime = 0;
    return true;
  }

  let moving = false;

  if (motion.target) {
    if (reduced) {
      motion.lon = motion.target.lon;
      motion.lat = motion.target.lat;
      if (motion.target.zoom !== undefined) motion.zoom = motion.target.zoom;
      motion.target = null;
      motion.velLon = 0;
      motion.velLat = 0;
      return false;
    }

    const dLon = angleDelta(motion.lon, motion.target.lon);
    const springLon: Spring = { position: 0, velocity: motion.velLon };
    springStep(springLon, dLon, delta, motion.stiffness, motion.damping);
    motion.lon = wrapLongitude(motion.lon + springLon.position);
    motion.velLon = springLon.velocity;

    const springLat: Spring = { position: motion.lat, velocity: motion.velLat };
    springStep(
      springLat,
      motion.target.lat,
      delta,
      motion.stiffness,
      motion.damping,
    );
    motion.lat = clamp(springLat.position, -motion.latLimit, motion.latLimit);
    motion.velLat = springLat.velocity;

    if (motion.target.zoom !== undefined) {
      motion.zoom += (motion.target.zoom - motion.zoom) * Math.min(1, delta * 8);
    }

    const settled =
      Math.abs(angleDelta(motion.lon, motion.target.lon)) < 0.08 &&
      Math.abs(motion.lat - motion.target.lat) < 0.08 &&
      Math.abs(motion.velLon) < 0.2 &&
      Math.abs(motion.velLat) < 0.2;

    if (settled) {
      motion.lon = motion.target.lon;
      motion.lat = motion.target.lat;
      if (motion.target.zoom !== undefined) motion.zoom = motion.target.zoom;
      motion.target = null;
      motion.velLon = 0;
      motion.velLat = 0;
    } else {
      moving = true;
    }
  } else {
    if (!reduced && (Math.abs(motion.velLon) > 0.2 || Math.abs(motion.velLat) > 0.2)) {
      motion.lon = wrapLongitude(motion.lon + motion.velLon * delta);
      motion.lat = clamp(
        motion.lat + motion.velLat * delta,
        -motion.latLimit,
        motion.latLimit,
      );
      const decay = Math.exp(-delta * 4.5);
      motion.velLon *= decay;
      motion.velLat *= decay;
      moving = true;
    } else {
      motion.velLon = 0;
      motion.velLat = 0;
    }

    if (!reduced && motion.autoRotate !== 0) {
      motion.idleTime += delta;
      if (motion.idleTime >= 2.5) {
        motion.lon = wrapLongitude(motion.lon + motion.autoRotate * delta);
        moving = true;
      } else {
        moving = true;
      }
    }
  }

  return moving;
}

export function useGlobeDrag(
  ref: React.RefObject<HTMLElement | null>,
  motionRef: React.RefObject<GlobeMotion>,
  options: {
    radius: () => number;
    axis?: "x" | "xy";
    onChange?: () => void;
    onTap?: () => void;
  },
): void {
  const optRef = React.useRef(options);
  optRef.current = options;

  React.useEffect(() => {
    const el = ref.current;
    if (!el) return;

    let activeId: number | null = null;
    let startX = 0;
    let startY = 0;
    let lastX = 0;
    let lastY = 0;
    let lastTime = 0;
    let moved = 0;

    const handleDown = (event: PointerEvent) => {
      if (event.button !== 0) return;
      activeId = event.pointerId;
      el.setPointerCapture?.(event.pointerId);
      startX = lastX = event.clientX;
      startY = lastY = event.clientY;
      lastTime = performance.now();
      moved = 0;
      const motion = motionRef.current;
      motion.dragging = true;
      motion.target = null;
      motion.velLon = 0;
      motion.velLat = 0;
      optRef.current.onChange?.();
    };

    const handleMove = (event: PointerEvent) => {
      if (event.pointerId !== activeId) return;
      const dx = event.clientX - lastX;
      const dy = event.clientY - lastY;
      moved = Math.max(
        moved,
        Math.hypot(event.clientX - startX, event.clientY - startY),
      );
      lastX = event.clientX;
      lastY = event.clientY;

      const now = performance.now();
      const dt = Math.max(0.008, (now - lastTime) / 1000);
      lastTime = now;

      const r = Math.max(40, optRef.current.radius());
      const motion = motionRef.current;
      const dLon = -(dx / r) / DEG;
      const dLat = optRef.current.axis === "x" ? 0 : (dy / r) / DEG;

      motion.lon = wrapLongitude(motion.lon + dLon);
      motion.lat = clamp(
        motion.lat + dLat,
        -motion.latLimit,
        motion.latLimit,
      );
      motion.velLon = clamp(dLon / dt, -180, 180);
      motion.velLat = clamp(dLat / dt, -90, 90);
      optRef.current.onChange?.();
    };

    const handleUp = (event: PointerEvent) => {
      if (event.pointerId !== activeId) return;
      activeId = null;
      el.releasePointerCapture?.(event.pointerId);
      const motion = motionRef.current;
      motion.dragging = false;
      motion.idleTime = 0;
      optRef.current.onChange?.();
      if (moved < 6) {
        optRef.current.onTap?.();
      }
    };

    el.addEventListener("pointerdown", handleDown);
    el.addEventListener("pointermove", handleMove);
    el.addEventListener("pointerup", handleUp);
    el.addEventListener("pointercancel", handleUp);

    return () => {
      el.removeEventListener("pointerdown", handleDown);
      el.removeEventListener("pointermove", handleMove);
      el.removeEventListener("pointerup", handleUp);
      el.removeEventListener("pointercancel", handleUp);
    };
  }, [ref, motionRef]);
}

/* Spatial Navigation & Label Placement -------------------------------------------------------------------- */

export const ARROW_DIRECTIONS: Record<string, readonly [number, number]> = {
  ArrowRight: [1, 0],
  ArrowLeft: [-1, 0],
  ArrowDown: [0, 1],
  ArrowUp: [0, -1],
};

export function spatialNavigate(
  points: readonly { x: number; y: number }[],
  index: number,
  direction: readonly [number, number],
): number {
  const origin = points[index];
  if (!origin) return index;
  let bestIdx = index;
  let bestScore = Infinity;

  for (let i = 0; i < points.length; i++) {
    if (i === index) continue;
    const dx = points[i].x - origin.x;
    const dy = points[i].y - origin.y;
    const along = dx * direction[0] + dy * direction[1];
    if (along <= 1e-3) continue;
    const perp = Math.abs(dx * -direction[1] + dy * direction[0]);
    const score = along + perp * 2.2;
    if (score < bestScore) {
      bestScore = score;
      bestIdx = i;
    }
  }
  return bestIdx;
}

export function placeLabels(
  anchors: readonly LabelAnchor[],
  stageWidth: number,
  stageHeight: number,
): LabelPlacement[] {
  const primary = anchors[0];
  if (!primary) return [];

  const gap = primary.gap ?? 12;
  const sides: readonly LabelPlacement["side"][] = [
    "right",
    "left",
    "top",
    "bottom",
  ];
  const others = anchors.slice(1);

  for (const side of sides) {
    const bx =
      side === "right"
        ? primary.x + gap
        : side === "left"
          ? primary.x - gap - primary.width
          : primary.x - primary.width / 2;
    const by =
      side === "top"
        ? primary.y - gap - primary.height
        : side === "bottom"
          ? primary.y + gap
          : primary.y - primary.height / 2;

    const inBounds =
      bx >= 0 &&
      by >= 0 &&
      bx + primary.width <= stageWidth &&
      by + primary.height <= stageHeight;
    if (!inBounds) continue;

    const clear = others.every(
      (o) =>
        o.x <= bx - 4 ||
        o.x >= bx + primary.width + 4 ||
        o.y <= by - 4 ||
        o.y >= by + primary.height + 4,
    );
    if (clear) {
      return anchors.map((_, i) => ({
        side: i === 0 ? side : "right",
        visible: true,
      }));
    }
  }

  return anchors.map(() => ({ side: "right", visible: false }));
}
