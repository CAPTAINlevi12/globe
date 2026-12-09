import * as React from "react";
import {
  Compass,
  ExternalLink,
  LocateFixed,
  MapPin,
  Navigation,
  Sparkles,
} from "lucide-react";
import {
  GeoGlobe,
  type GeoGlobeHandle,
  type GlobeConnection,
  type GlobeLocation,
} from "@/components/ui/geo-globe";

export const RVITM_TARGET = {
  id: "rvitm-bengaluru",
  name: "RV Institute of Technology and Management (RVITM)",
  shortLabel: "RVITM · Bengaluru",
  address:
    "Chaithanya Layout, 8th Phase, JP Nagar, Bengaluru, Karnataka 560076, India",
  lat: 12.873065394498951,
  lon: 77.57619181674718,
} as const;

interface PlaceEntry extends GlobeLocation {
  readonly fullName: string;
  readonly category: string;
  readonly area: string;
  readonly distanceLabel?: string;
}

const PLACES: readonly PlaceEntry[] = [
  {
    id: RVITM_TARGET.id,
    label: RVITM_TARGET.shortLabel,
    fullName: RVITM_TARGET.name,
    category: "Campus · Primary Pin",
    area: RVITM_TARGET.address,
    lat: RVITM_TARGET.lat,
    lon: RVITM_TARGET.lon,
    distanceLabel: "Target",
  },
  {
    id: "kothnur-jp8",
    label: "Kothnur · JP Nagar 8th Phase",
    fullName: "Kothnur & Chaithanya Layout",
    category: "Neighborhood",
    area: "South Bengaluru, Karnataka 560076",
    lat: 12.8712,
    lon: 77.5798,
    distanceLabel: "0.4 km",
  },
  {
    id: "bannerghatta-meenakshi",
    label: "Bannerghatta Rd · Meenakshi Mall",
    fullName: "Royal Meenakshi Mall, Hulimavu",
    category: "Landmark",
    area: "Bannerghatta Main Rd, Bengaluru 560076",
    lat: 12.876,
    lon: 77.5955,
    distanceLabel: "2.1 km",
  },
  {
    id: "jp-nagar-metro",
    label: "JP Nagar Metro Hub",
    fullName: "JP Nagar Metro Station (Green Line)",
    category: "Transit",
    area: "Kanakapura Rd, JP Nagar, Bengaluru",
    lat: 12.9064,
    lon: 77.5731,
    distanceLabel: "3.7 km",
  },
  {
    id: "rvce-mysore-rd",
    label: "RVCE · Mysore Road",
    fullName: "RV College of Engineering",
    category: "Sister Campus",
    area: "Mysore Rd, RV Vidyaniketan Post, Bengaluru",
    lat: 12.9237,
    lon: 77.4987,
    distanceLabel: "10.1 km",
  },
  {
    id: "blr-airport",
    label: "BLR Airport",
    fullName: "Kempegowda International Airport",
    category: "Airport",
    area: "Devanahalli, Bengaluru, Karnataka",
    lat: 13.1986,
    lon: 77.7066,
    distanceLabel: "38 km",
  },
  {
    id: "mumbai",
    label: "Mumbai",
    fullName: "Mumbai, Maharashtra",
    category: "India Hub",
    area: "Western India",
    lat: 19.076,
    lon: 72.8777,
  },
  {
    id: "new-delhi",
    label: "New Delhi",
    fullName: "New Delhi, NCR",
    category: "India Hub",
    area: "Northern India",
    lat: 28.6139,
    lon: 77.209,
  },
  {
    id: "singapore",
    label: "Singapore",
    fullName: "Singapore",
    category: "Global Hub",
    area: "Southeast Asia",
    lat: 1.3521,
    lon: 103.8198,
  },
  {
    id: "london",
    label: "London",
    fullName: "London, UK",
    category: "Global Hub",
    area: "United Kingdom",
    lat: 51.5074,
    lon: -0.1278,
  },
  {
    id: "san-francisco",
    label: "San Francisco",
    fullName: "San Francisco, CA",
    category: "Global Hub",
    area: "United States",
    lat: 37.7749,
    lon: -122.4194,
  },
];

// Keep distinct markers visible on the globe without stacking all local Bengaluru pins on top of one another
const GLOBE_MARKERS: readonly GlobeLocation[] = [
  PLACES[0], // RVITM Bengaluru
  PLACES[6], // Mumbai
  PLACES[7], // New Delhi
  PLACES[8], // Singapore
  PLACES[9], // London
  PLACES[10], // San Francisco
];

const NEARBY_BENGALURU_PLACES = PLACES.slice(0, 6);

const INITIAL_CONNECTIONS: readonly GlobeConnection[] = [
  { id: "init-1", from: "london", to: RVITM_TARGET.id, tone: "accent" },
  { id: "init-2", from: "singapore", to: RVITM_TARGET.id, tone: "info" },
  { id: "init-3", from: "mumbai", to: RVITM_TARGET.id, tone: "success" },
];

export default function App() {
  const globeRef = React.useRef<GeoGlobeHandle>(null);
  const pointerStartRef = React.useRef<{ x: number; y: number } | null>(null);
  const pulseCounterRef = React.useRef(1);

  const [selectedId, setSelectedId] = React.useState<string | null>(
    RVITM_TARGET.id,
  );
  const [activePlace, setActivePlace] = React.useState<PlaceEntry>(PLACES[0]);
  const [pinnedBanner, setPinnedBanner] = React.useState(false);

  const pointToRvitm = React.useCallback((withPulse = true) => {
    setSelectedId(RVITM_TARGET.id);
    setActivePlace(PLACES[0]);
    setPinnedBanner(true);
    globeRef.current?.flyTo({
      lat: RVITM_TARGET.lat,
      lon: RVITM_TARGET.lon,
    });

    if (withPulse) {
      const origins = ["singapore", "london", "new-delhi", "mumbai", "san-francisco"];
      const from = origins[pulseCounterRef.current % origins.length];
      globeRef.current?.push({
        id: `rvitm-ping-${pulseCounterRef.current++}`,
        from,
        to: RVITM_TARGET.id,
        tone: "accent",
      });
    }
  }, []);

  const focusPlace = React.useCallback((place: PlaceEntry) => {
    setActivePlace(place);
    const onGlobe = GLOBE_MARKERS.some((m) => m.id === place.id);
    setSelectedId(onGlobe ? place.id : RVITM_TARGET.id);
    globeRef.current?.flyTo({ lat: place.lat, lon: place.lon });
    setPinnedBanner(place.id === RVITM_TARGET.id);
  }, []);

  const handleStagePointerDown = (event: React.PointerEvent<HTMLDivElement>) => {
    pointerStartRef.current = { x: event.clientX, y: event.clientY };
  };

  const handleStagePointerUp = (event: React.PointerEvent<HTMLDivElement>) => {
    const start = pointerStartRef.current;
    pointerStartRef.current = null;
    if (!start) return;

    const moved = Math.hypot(event.clientX - start.x, event.clientY - start.y);
    if (moved >= 6) return;

    const target = event.target as HTMLElement | null;
    if (target?.closest("button")) return;

    // Clicking anywhere on the globe points directly to RVITM (12.873065394498951, 77.57619181674718)
    pointToRvitm(true);
  };

  const handleValueChange = (next: string | null) => {
    if (next === null) {
      // Keep pointing to RVITM instead of clearing selection when the globe surface is tapped
      return;
    }
    setSelectedId(next);
    const found = PLACES.find((p) => p.id === next);
    if (found) {
      setActivePlace(found);
      setPinnedBanner(found.id === RVITM_TARGET.id);
    }
  };

  const mapsUrl = `https://www.google.com/maps?q=${activePlace.lat},${activePlace.lon}`;

  return (
    <div className="min-h-screen bg-background text-foreground">
      <div className="mx-auto grid max-w-6xl grid-cols-1 items-center gap-8 px-5 py-8 lg:grid-cols-[minmax(0,1.15fr)_minmax(340px,0.85fr)] lg:py-12">
        {/* Interactive Dotted 3D Globe */}
        <div className="relative flex flex-col items-center">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-3 w-full">
            <div className="inline-flex items-center gap-2 rounded-full border border-border bg-card px-3 py-1 text-xs text-muted-foreground">
              <Compass className="h-3.5 w-3.5 text-lumesec" />
              <span>Click anywhere on the globe to pin RVITM Bengaluru</span>
            </div>

            <button
              type="button"
              onClick={() => pointToRvitm(true)}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-lumesec/40 bg-lumesec/15 px-3 py-1 text-xs font-medium text-foreground transition hover:bg-lumesec/25"
            >
              <LocateFixed className="h-3.5 w-3.5 text-lumesec" />
              <span>Locate RVITM</span>
            </button>
          </div>

          <div
            onPointerDown={handleStagePointerDown}
            onPointerUp={handleStagePointerUp}
            className="relative w-full rounded-2xl border border-border bg-card/60 p-2 shadow-2xl"
          >
            <GeoGlobe
              ref={globeRef}
              className="mx-auto w-full max-w-none"
              locations={GLOBE_MARKERS}
              connections={INITIAL_CONNECTIONS}
              value={selectedId}
              onValueChange={handleValueChange}
              defaultCenter={{ lat: 20, lon: 62 }}
              autoRotate
              density="fine"
              coastline
              label="Interactive map globe centered on RVITM Bengaluru"
            />
          </div>
        </div>

        {/* Location Details + Nearby Places Directory */}
        <aside className="flex flex-col gap-4 rounded-2xl border border-border bg-card p-5 shadow-xl">
          <div className="flex items-start justify-between gap-3 border-b border-border pb-4">
            <div>
              <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.16em] text-lumesec">
                <MapPin className="h-3.5 w-3.5" />
                <span>{activePlace.category}</span>
              </div>
              <h1 className="mt-1.5 text-lg font-semibold leading-snug text-foreground">
                {activePlace.fullName}
              </h1>
              <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
                {activePlace.area}
              </p>
            </div>

            {pinnedBanner && (
              <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-lumesec/15 px-2.5 py-1 text-[11px] font-medium text-lumesec">
                <Sparkles className="h-3 w-3" />
                Pinned
              </span>
            )}
          </div>

          {/* Exact coordinates + Google Maps link */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-muted/50 px-3.5 py-2.5">
            <div>
              <div className="text-[10px] font-medium uppercase tracking-wider text-muted-foreground">
                Coordinates
              </div>
              <div className="font-mono text-xs text-foreground">
                {activePlace.lat.toFixed(6)}, {activePlace.lon.toFixed(6)}
              </div>
            </div>

            <a
              href={mapsUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-lg bg-lumesec px-3 py-1.5 text-xs font-medium text-lumesec-foreground transition hover:brightness-110"
            >
              <Navigation className="h-3.5 w-3.5" />
              <span>Open Map</span>
              <ExternalLink className="h-3 w-3" />
            </a>
          </div>

          {/* Names & Places around 12.873065394498951, 77.57619181674718 */}
          <div>
            <div className="mb-2 flex items-center justify-between text-xs font-medium text-muted-foreground">
              <span>Names &amp; Places near RVITM</span>
              <span className="font-mono text-[11px]">JP Nagar 8th Phase</span>
            </div>

            <div className="flex flex-col gap-1.5">
              {NEARBY_BENGALURU_PLACES.map((place) => {
                const isActive = activePlace.id === place.id;
                return (
                  <button
                    key={place.id}
                    type="button"
                    onClick={() => focusPlace(place)}
                    className={`flex w-full cursor-pointer items-center justify-between gap-3 rounded-xl border px-3 py-2 text-left transition ${
                      isActive
                        ? "border-lumesec/60 bg-lumesec/10 text-foreground"
                        : "border-transparent bg-muted/40 text-muted-foreground hover:border-border hover:bg-muted hover:text-foreground"
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="truncate text-sm font-medium text-foreground">
                        {place.fullName}
                      </div>
                      <div className="truncate text-xs text-muted-foreground">
                        {place.category} · {place.area}
                      </div>
                    </div>
                    {place.distanceLabel && (
                      <span className="shrink-0 font-mono text-[11px] text-lumesec">
                        {place.distanceLabel}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
