export interface DemoCity {
  readonly name: string;
  readonly weight: number;
}

export interface DemoRegion {
  readonly id: string;
  readonly label: string;
  readonly lat: number;
  readonly lon: number;
  readonly city: string;
}

export const DEMO_CITIES: readonly DemoCity[] = [
  { name: "Bengaluru", weight: 1.4 },
  { name: "Mumbai", weight: 1.0 },
  { name: "New Delhi", weight: 1.0 },
  { name: "Singapore", weight: 1.1 },
  { name: "Tokyo", weight: 1.1 },
  { name: "London", weight: 1.1 },
  { name: "Frankfurt", weight: 1.0 },
  { name: "Ashburn", weight: 1.2 },
  { name: "San Francisco", weight: 1.0 },
  { name: "Sao Paulo", weight: 0.7 },
  { name: "Sydney", weight: 0.8 },
  { name: "Dubai", weight: 0.9 },
];

export const DEMO_REGIONS: readonly DemoRegion[] = [
  { id: "in-blr", label: "Bengaluru", lat: 12.8731, lon: 77.5762, city: "Bengaluru" },
  { id: "in-bom", label: "Mumbai", lat: 19.076, lon: 72.8777, city: "Mumbai" },
  { id: "in-del", label: "New Delhi", lat: 28.6139, lon: 77.209, city: "New Delhi" },
  { id: "ap-sin", label: "Singapore", lat: 1.3521, lon: 103.8198, city: "Singapore" },
  { id: "ap-tyo", label: "Tokyo", lat: 35.6762, lon: 139.6503, city: "Tokyo" },
  { id: "eu-lon", label: "London", lat: 51.5074, lon: -0.1278, city: "London" },
  { id: "eu-fra", label: "Frankfurt", lat: 50.1109, lon: 8.6821, city: "Frankfurt" },
  { id: "us-east", label: "Ashburn", lat: 39.0438, lon: -77.4874, city: "Ashburn" },
  { id: "us-west", label: "San Francisco", lat: 37.7749, lon: -122.4194, city: "San Francisco" },
  { id: "sa-gru", label: "Sao Paulo", lat: -23.5505, lon: -46.6333, city: "Sao Paulo" },
  { id: "ap-syd", label: "Sydney", lat: -33.8688, lon: 151.2093, city: "Sydney" },
  { id: "me-dxb", label: "Dubai", lat: 25.2048, lon: 55.2708, city: "Dubai" },
];

export function createRandom(seed: string): () => number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return () => {
    h += 0x6d2b79f5;
    let t = Math.imul(h ^ (h >>> 15), 1 | h);
    t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function pickWeighted<T>(
  random: () => number,
  items: readonly T[],
  weight: (item: T) => number,
): T {
  let total = 0;
  for (const item of items) total += Math.max(0, weight(item));
  let r = random() * (total || 1);
  for (const item of items) {
    r -= Math.max(0, weight(item));
    if (r <= 0) return item;
  }
  return items[items.length - 1];
}
