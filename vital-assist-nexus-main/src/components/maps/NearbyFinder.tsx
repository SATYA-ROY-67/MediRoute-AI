import { useEffect, useMemo, useRef, useState } from "react";
import "leaflet/dist/leaflet.css";
import type { Map as LeafletMap, LayerGroup, CircleMarker, Circle } from "leaflet";
import {
  LocateFixed, Search, Building2, Stethoscope, Droplet, Pill, Phone, Navigation, BadgeCheck, Loader2, MapPin, Siren, AlertTriangle,
} from "lucide-react";
import { toast } from "sonner";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { cn } from "@/lib/utils";
import { INDIA_CENTER, OSM_ATTRIBUTION, directionsUrl, fmtKm, inIndia, type Facility, type FacilityKind, type Place } from "@/lib/nearby";
import { findNearby, getCurrentPosition, placeName, searchPlaces } from "@/lib/nearby-client";

const KINDS: { value: FacilityKind; label: string; icon: typeof Building2; color: string; letter: string }[] = [
  { value: "hospital", label: "Hospitals", icon: Building2, color: "#2563eb", letter: "H" },
  { value: "clinic", label: "Clinics", icon: Stethoscope, color: "#0d9488", letter: "C" },
  { value: "blood_bank", label: "Blood banks", icon: Droplet, color: "#dc2626", letter: "B" },
  { value: "pharmacy", label: "Pharmacies", icon: Pill, color: "#9333ea", letter: "P" },
];
const kindMeta = (k: FacilityKind) => KINDS.find((x) => x.value === k)!;
const LAST_PLACE_KEY = "mediroute:last-place";

type Props = { className?: string; mapHeight?: number };

/**
 * Pan-India nearby care finder. Real map (Leaflet + OpenStreetMap tiles),
 * real facility data (OpenStreetMap) merged with MediRoute-registered
 * hospitals and blood banks, which carry live capacity.
 */
export function NearbyFinder({ className, mapHeight = 520 }: Props) {
  const mapEl = useRef<HTMLDivElement>(null);
  const mapRef = useRef<LeafletMap | null>(null);
  const layerRef = useRef<LayerGroup | null>(null);
  const meRef = useRef<{ dot: CircleMarker; ring: Circle } | null>(null);
  const LRef = useRef<typeof import("leaflet") | null>(null);

  const [origin, setOrigin] = useState<Place | null>(null);
  const [radius, setRadius] = useState(5);
  const [kinds, setKinds] = useState<FacilityKind[]>(["hospital", "clinic", "blood_bank"]);
  const [facilities, setFacilities] = useState<Facility[]>([]);
  const [loading, setLoading] = useState(false);
  const [locating, setLocating] = useState(false);
  const [degraded, setDegraded] = useState(false);
  const [query, setQuery] = useState("");
  const [suggestions, setSuggestions] = useState<Place[]>([]);
  const [selected, setSelected] = useState<string | null>(null);
  const [mapReady, setMapReady] = useState(false);

  const visible = useMemo(() => facilities.filter((f) => kinds.includes(f.kind)), [facilities, kinds]);

  // 1. Create the Leaflet map once, in the browser only.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const L = (await import("leaflet")).default;
      if (cancelled || !mapEl.current || mapRef.current) return;
      LRef.current = L;
      const map = L.map(mapEl.current, { zoomControl: true, attributionControl: true })
        .setView([INDIA_CENTER.lat, INDIA_CENTER.lng], 5);
      L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
        maxZoom: 19, attribution: `<a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">${OSM_ATTRIBUTION}</a>`,
      }).addTo(map);
      layerRef.current = L.layerGroup().addTo(map);
      mapRef.current = map;
      setMapReady(true);
    })();
    return () => {
      cancelled = true;
      mapRef.current?.remove();
      mapRef.current = null;
    };
  }, []);

  // 2. Start from the last place used (if any), otherwise try GPS quietly.
  useEffect(() => {
    try {
      const saved = localStorage.getItem(LAST_PLACE_KEY);
      if (saved) { setOrigin(JSON.parse(saved) as Place); return; }
    } catch { /* storage unavailable */ }
    locateMe(true);
  }, []);

  // 3. Fetch facilities whenever the origin or radius changes.
  useEffect(() => {
    if (!origin) return;
    let stale = false;
    setLoading(true);
    findNearby(origin.lat, origin.lng, radius)
      .then(({ facilities, degraded }) => {
        if (stale) return;
        setFacilities(facilities);
        setDegraded(degraded);
      })
      .catch(() => !stale && setDegraded(true))
      .finally(() => !stale && setLoading(false));
    try { localStorage.setItem(LAST_PLACE_KEY, JSON.stringify(origin)); } catch { /* ignore */ }
    return () => { stale = true; };
  }, [origin, radius]);

  // 4. Draw "you are here" + search radius.
  useEffect(() => {
    const L = LRef.current, map = mapRef.current;
    if (!L || !map || !origin) return;
    meRef.current?.dot.remove();
    meRef.current?.ring.remove();
    const ring = L.circle([origin.lat, origin.lng], { radius: radius * 1000, color: "#2563eb", weight: 1, fillOpacity: 0.04 }).addTo(map);
    const dot = L.circleMarker([origin.lat, origin.lng], { radius: 8, color: "#fff", weight: 3, fillColor: "#2563eb", fillOpacity: 1 })
      .bindTooltip("You are here").addTo(map);
    meRef.current = { dot, ring };
    map.fitBounds(ring.getBounds(), { padding: [12, 12] });
  }, [origin, radius, mapReady]);

  // 5. Draw facility markers.
  useEffect(() => {
    const L = LRef.current, layer = layerRef.current;
    if (!L || !layer) return;
    layer.clearLayers();
    for (const f of visible) {
      const m = kindMeta(f.kind);
      const verified = f.source === "mediroute";
      const icon = L.divIcon({
        className: "",
        iconSize: [28, 28],
        iconAnchor: [14, 14],
        html: `<div style="width:28px;height:28px;border-radius:9999px;background:${m.color};color:#fff;display:grid;place-items:center;font:700 12px system-ui;border:${verified ? "3px solid #facc15" : "2px solid #fff"};box-shadow:0 2px 6px rgba(0,0,0,.3)">${m.letter}</div>`,
      });
      const popup = document.createElement("div");
      popup.style.minWidth = "180px";
      const title = document.createElement("b");
      title.textContent = f.name;
      const meta = document.createElement("div");
      meta.textContent = `${m.label.replace(/s$/, "")} · ${fmtKm(f.distanceKm)}`;
      const link = document.createElement("a");
      link.href = directionsUrl(f, origin ?? undefined);
      link.target = "_blank";
      link.rel = "noreferrer";
      link.textContent = "Directions →";
      popup.append(title, meta, link);
      L.marker([f.lat, f.lng], { icon }).bindPopup(popup).on("click", () => setSelected(f.id)).addTo(layer);
    }
  }, [visible, origin, mapReady]);

  async function locateMe(silent = false) {
    setLocating(true);
    try {
      const pos = await getCurrentPosition();
      if (!inIndia(pos.lat, pos.lng) && !silent) toast.info("You seem to be outside India — results may be limited.");
      setOrigin({ label: "Your location", lat: pos.lat, lng: pos.lng });
      placeName(pos.lat, pos.lng).then((label) => label && setOrigin((o) => (o && o.lat === pos.lat ? { ...o, label } : o)));
    } catch (e) {
      if (!silent) toast.error(e instanceof Error ? e.message : "Couldn't get your location.");
    } finally {
      setLocating(false);
    }
  }

  async function runSearch(e?: React.FormEvent) {
    e?.preventDefault();
    if (query.trim().length < 3) return;
    try {
      const places = await searchPlaces(query);
      if (!places.length) toast.error("No place found. Try a city, area or 6-digit PIN code.");
      if (places.length === 1) pick(places[0]); else setSuggestions(places);
    } catch {
      toast.error("Place search is unavailable right now. Use your current location instead.");
    }
  }

  function pick(p: Place) {
    setOrigin(p);
    setSuggestions([]);
    setQuery(p.label.split(",")[0]);
  }

  function focus(f: Facility) {
    setSelected(f.id);
    mapRef.current?.setView([f.lat, f.lng], 16, { animate: true });
  }

  const toggleKind = (k: FacilityKind) =>
    setKinds((ks) => (ks.includes(k) ? (ks.length > 1 ? ks.filter((x) => x !== k) : ks) : [...ks, k]));

  return (
    <div className={cn("space-y-4", className)}>
      {/* Emergency numbers — always visible */}
      <div className="flex flex-wrap items-center gap-2 rounded-xl border border-destructive/30 bg-destructive/5 px-4 py-2.5 text-sm">
        <Siren className="h-4 w-4 text-destructive" />
        <span className="font-semibold">In an emergency, call now:</span>
        <a href="tel:112" className="rounded-md bg-destructive px-2 py-0.5 font-bold text-destructive-foreground">112</a>
        <span className="text-muted-foreground">National emergency</span>
        <a href="tel:108" className="rounded-md bg-destructive px-2 py-0.5 font-bold text-destructive-foreground">108</a>
        <span className="text-muted-foreground">Ambulance</span>
      </div>

      {/* Controls */}
      <Card className="p-4">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
          <Button onClick={() => locateMe(false)} disabled={locating} className="shrink-0">
            {locating ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <LocateFixed className="mr-2 h-4 w-4" />}
            Use my location
          </Button>
          <form onSubmit={runSearch} className="relative flex flex-1 gap-2">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="City, area or PIN code — e.g. Andheri, 141001, Guwahati" className="pl-9" />
              {suggestions.length > 1 && (
                <div className="absolute z-[1000] mt-1 w-full overflow-hidden rounded-lg border border-border bg-popover shadow-lg">
                  {suggestions.map((s) => (
                    <button type="button" key={`${s.lat},${s.lng}`} onClick={() => pick(s)}
                      className="flex w-full items-start gap-2 px-3 py-2 text-left text-sm hover:bg-muted">
                      <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-muted-foreground" />{s.label}
                    </button>
                  ))}
                </div>
              )}
            </div>
            <Button type="submit" variant="outline">Search</Button>
          </form>
          <Select value={String(radius)} onValueChange={(v) => setRadius(Number(v))}>
            <SelectTrigger className="w-full lg:w-32"><SelectValue /></SelectTrigger>
            <SelectContent>
              {[2, 5, 10, 25].map((r) => <SelectItem key={r} value={String(r)}>Within {r} km</SelectItem>)}
            </SelectContent>
          </Select>
        </div>
        <div className="mt-3 flex flex-wrap gap-2">
          {KINDS.map((k) => {
            const on = kinds.includes(k.value);
            const n = facilities.filter((f) => f.kind === k.value).length;
            return (
              <button key={k.value} type="button" onClick={() => toggleKind(k.value)}
                className={cn("inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold transition-colors",
                  on ? "border-primary bg-primary/10 text-primary" : "border-border text-muted-foreground hover:text-foreground")}>
                <k.icon className="h-3.5 w-3.5" style={{ color: on ? k.color : undefined }} />{k.label}
                {origin && !loading && <span className="opacity-70">{n}</span>}
              </button>
            );
          })}
        </div>
      </Card>

      <div className="grid gap-4 lg:grid-cols-[1fr_380px]">
        <Card className="relative overflow-hidden p-0">
          <div ref={mapEl} style={{ height: mapHeight }} className="z-0 w-full" />
          {!origin && (
            <div className="pointer-events-none absolute inset-0 z-[500] grid place-items-center bg-background/60 p-6 text-center">
              <div>
                <MapPin className="mx-auto h-8 w-8 text-primary" />
                <p className="mt-2 font-display text-lg font-bold">Find care near you, anywhere in India</p>
                <p className="text-sm text-muted-foreground">Share your location or search a city / PIN code.</p>
              </div>
            </div>
          )}
        </Card>

        <Card className="flex flex-col p-0" style={{ maxHeight: mapHeight }}>
          <div className="border-b border-border p-4">
            <div className="text-xs uppercase tracking-wider text-muted-foreground">Near</div>
            <div className="truncate font-display font-bold">{origin?.label ?? "—"}</div>
            {origin && !loading && <div className="text-xs text-muted-foreground">{visible.length} places within {radius} km · nearest first</div>}
          </div>
          {degraded && (
            <div className="flex items-start gap-2 border-b border-border bg-warning/10 p-3 text-xs">
              <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              Map data servers are busy, so only MediRoute-registered places are shown. Try again in a minute.
            </div>
          )}
          <div className="flex-1 space-y-2 overflow-y-auto p-3">
            {loading ? (
              Array.from({ length: 5 }).map((_, i) => <Skeleton key={i} className="h-20" />)
            ) : !origin ? (
              <p className="p-4 text-center text-sm text-muted-foreground">Results appear here.</p>
            ) : visible.length === 0 ? (
              <p className="p-4 text-center text-sm text-muted-foreground">Nothing found within {radius} km. Try a bigger radius.</p>
            ) : (
              visible.map((f) => {
                const m = kindMeta(f.kind);
                return (
                  <div key={f.id} onClick={() => focus(f)}
                    className={cn("cursor-pointer rounded-lg border p-3 transition-colors hover:border-primary/50",
                      selected === f.id ? "border-primary bg-primary/5" : "border-border")}>
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 text-sm font-semibold">
                          <m.icon className="h-3.5 w-3.5 shrink-0" style={{ color: m.color }} />
                          <span className="truncate">{f.name}</span>
                        </div>
                        {f.address && <div className="truncate text-xs text-muted-foreground">{f.address}</div>}
                        <div className="mt-1 flex flex-wrap gap-1">
                          {f.source === "mediroute" && (
                            <Badge variant="secondary" className="text-[10px]"><BadgeCheck className="mr-1 h-3 w-3" />On MediRoute</Badge>
                          )}
                          {f.icuFree != null && (
                            <Badge variant="outline" className="text-[10px]">{f.icuFree} ICU free{f.isSample ? " (sample)" : ""}</Badge>
                          )}
                          {f.emergency && f.source === "osm" && <Badge variant="outline" className="text-[10px]">24×7 emergency</Badge>}
                        </div>
                      </div>
                      <span className="shrink-0 text-xs font-bold text-primary">{fmtKm(f.distanceKm)}</span>
                    </div>
                    <div className="mt-2 flex gap-2">
                      {f.phone && (
                        <Button asChild size="sm" variant="outline" className="h-7 text-xs" onClick={(e) => e.stopPropagation()}>
                          <a href={`tel:${f.phone.split(/[;,]/)[0].replace(/\s/g, "")}`}><Phone className="mr-1 h-3 w-3" />Call</a>
                        </Button>
                      )}
                      <Button asChild size="sm" className="h-7 text-xs" onClick={(e) => e.stopPropagation()}>
                        <a href={directionsUrl(f, origin ?? undefined)} target="_blank" rel="noreferrer"><Navigation className="mr-1 h-3 w-3" />Directions</a>
                      </Button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
          <div className="border-t border-border px-4 py-2 text-[10px] text-muted-foreground">
            Facility data {OSM_ATTRIBUTION} (ODbL). Always confirm by phone before travelling.
          </div>
        </Card>
      </div>
    </div>
  );
}
