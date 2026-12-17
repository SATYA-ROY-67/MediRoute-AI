/**
 * Pan-India "nearby care" lookup.
 *
 * Data: OpenStreetMap (ODbL) via the Overpass API for facilities and
 * Photon / Nominatim for place search. All free, no API key.
 *
 * The same functions run on the server (our /api/nearby and /api/geocode
 * routes, which add caching and a proper User-Agent) and in the browser as
 * a fallback if our API is unreachable.
 */

export type FacilityKind = "hospital" | "clinic" | "blood_bank" | "pharmacy";

export type Facility = {
  id: string;
  name: string;
  kind: FacilityKind;
  lat: number;
  lng: number;
  distanceKm: number;
  phone?: string;
  address?: string;
  emergency?: boolean;
  website?: string;
  openingHours?: string;
  source: "osm" | "mediroute";
  /** MediRoute-registered facilities carry live capacity */
  icuFree?: number | null;
  bedsFree?: number | null;
  isSample?: boolean;
};

export type Place = { label: string; lat: number; lng: number };

export const OSM_ATTRIBUTION = "© OpenStreetMap contributors";

/** India's bounding box (with a little margin). Used to validate input. */
export const INDIA_BOUNDS = { minLat: 6, maxLat: 37.6, minLng: 68, maxLng: 97.5 };
export const INDIA_CENTER: Place = { label: "India", lat: 22.5, lng: 79 };

export function inIndia(lat: number, lng: number) {
  return lat >= INDIA_BOUNDS.minLat && lat <= INDIA_BOUNDS.maxLat && lng >= INDIA_BOUNDS.minLng && lng <= INDIA_BOUNDS.maxLng;
}

/** Great-circle distance in km (haversine formula). */
export function haversineKm(aLat: number, aLng: number, bLat: number, bLng: number) {
  const R = 6371;
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(bLat - aLat);
  const dLng = toRad(bLng - aLng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(aLat)) * Math.cos(toRad(bLat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

/** Round coordinates so nearby requests share a cache entry (~110 m grid). */
export const roundCoord = (n: number) => Math.round(n * 1000) / 1000;

export const OVERPASS_ENDPOINTS = [
  "https://overpass-api.de/api/interpreter",
  "https://overpass.private.coffee/api/interpreter",
  "https://maps.mail.ru/osm/tools/overpass/api/interpreter",
  "https://overpass.kumi.systems/api/interpreter",
];

export function overpassQuery(lat: number, lng: number, radiusM: number) {
  const a = `(around:${Math.round(radiusM)},${lat},${lng})`;
  return `[out:json][timeout:25];
(
  nwr["amenity"="hospital"]${a};
  nwr["healthcare"="hospital"]${a};
  nwr["amenity"="clinic"]${a};
  nwr["healthcare"="clinic"]${a};
  nwr["healthcare"~"^(blood_bank|blood_donation)$"]${a};
  nwr["amenity"="pharmacy"]${a};
);
out center tags 400;`;
}

type OsmElement = {
  type: string;
  id: number;
  lat?: number;
  lon?: number;
  center?: { lat: number; lon: number };
  tags?: Record<string, string>;
};

function kindOf(tags: Record<string, string>): FacilityKind | null {
  const hc = tags.healthcare ?? "";
  if (hc === "blood_bank" || hc === "blood_donation") return "blood_bank";
  if (tags.amenity === "hospital" || hc === "hospital") return "hospital";
  if (tags.amenity === "clinic" || hc === "clinic" || tags.amenity === "doctors") return "clinic";
  if (tags.amenity === "pharmacy" || hc === "pharmacy") return "pharmacy";
  return null;
}

function addressOf(t: Record<string, string>) {
  if (t["addr:full"]) return t["addr:full"];
  const parts = [t["addr:housenumber"], t["addr:street"], t["addr:suburb"] ?? t["addr:neighbourhood"], t["addr:city"] ?? t["addr:district"], t["addr:postcode"]]
    .filter(Boolean);
  return parts.length ? parts.join(", ") : undefined;
}

export function parseOverpass(json: { elements?: OsmElement[] }, originLat: number, originLng: number): Facility[] {
  const out: Facility[] = [];
  for (const el of json.elements ?? []) {
    const t = el.tags ?? {};
    const kind = kindOf(t);
    const lat = el.lat ?? el.center?.lat;
    const lng = el.lon ?? el.center?.lon;
    if (!kind || lat == null || lng == null) continue;
    const name = t["name:en"] || t.name || t.operator;
    if (!name || isVeterinary(name) || t.healthcare === "veterinary") continue; // unnamed or animal care: skip
    out.push({
      id: `osm-${el.type}-${el.id}`,
      name,
      kind,
      lat,
      lng,
      distanceKm: haversineKm(originLat, originLng, lat, lng),
      phone: t.phone || t["contact:phone"] || t["phone:mobile"] || undefined,
      address: addressOf(t),
      emergency: t.emergency === "yes" ? true : t.emergency === "no" ? false : undefined,
      website: t.website || t["contact:website"] || undefined,
      openingHours: t.opening_hours || undefined,
      source: "osm",
    });
  }
  return dedupe(out);
}

async function withTimeout(url: string, init: RequestInit, ms: number) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), ms);
  try {
    return await fetch(url, { ...init, signal: ctrl.signal });
  } finally {
    clearTimeout(timer);
  }
}

/** Query all Overpass mirrors at once and take the first good answer. */
async function overpassFirstSuccess(lat: number, lng: number, radiusKm: number, headers: Record<string, string>) {
  const body = "data=" + encodeURIComponent(overpassQuery(lat, lng, radiusKm * 1000));
  const errors: string[] = [];
  const attempts = OVERPASS_ENDPOINTS.map(async (endpoint) => {
    const host = new URL(endpoint).host;
    try {
      const res = await withTimeout(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded", Accept: "application/json", ...headers },
        body,
      }, 9000);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const text = await res.text();
      if (!text.trimStart().startsWith("{")) throw new Error("non-JSON reply");
      return parseOverpass(JSON.parse(text), lat, lng);
    } catch (e) {
      errors.push(`${host}: ${e instanceof Error ? e.message : String(e)}`);
      throw e;
    }
  });
  try {
    return await Promise.any(attempts);
  } catch {
    throw new Error("Overpass mirrors failed — " + errors.join(" | "));
  }
}

// Photon ORs repeated osm_tag filters, so two requests cover every facility type.
const PHOTON_GROUPS: string[][] = [
  ["amenity:hospital", "healthcare:hospital", "healthcare:blood_bank", "healthcare:blood_donation"],
  ["amenity:clinic", "healthcare:clinic", "amenity:doctors", "amenity:pharmacy"],
];
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

function photonKind(key: string, value: string): FacilityKind | null {
  return kindOf({ [key]: value });
}

/** Backup source: Photon's reverse search filtered by OSM tag (independent of Overpass). */
async function photonNearby(lat: number, lng: number, radiusKm: number, headers: Record<string, string>) {
  type PF = { geometry: { coordinates: [number, number] }; properties: Record<string, string | number> };
  const features: PF[] = [];
  const errors: string[] = [];
  for (const group of PHOTON_GROUPS) {
    const url = `https://photon.komoot.io/reverse?lat=${lat}&lon=${lng}&radius=${radiusKm}&limit=50&lang=en&`
      + group.map((t) => `osm_tag=${encodeURIComponent(t)}`).join("&");
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const res = await withTimeout(url, { headers }, 9000);
        if (res.status === 429 && attempt === 0) { await sleep(1200); continue; }
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        features.push(...(((await res.json()) as { features?: PF[] }).features ?? []));
        break;
      } catch (e) {
        if (attempt === 1) errors.push(e instanceof Error ? e.message : String(e));
        else await sleep(600);
      }
    }
  }
  if (!features.length && errors.length) throw new Error("Photon failed — " + errors.join(" | "));
  const out: Facility[] = [];
  for (const f of features) {
    const p = f.properties;
    const name = p.name ? String(p.name) : "";
    const kind = photonKind(String(p.osm_key ?? ""), String(p.osm_value ?? ""));
    if (!name || !kind || isVeterinary(name)) continue;
    const [fLng, fLat] = f.geometry.coordinates;
    const d = haversineKm(lat, lng, fLat, fLng);
    if (d > radiusKm) continue;
    const address = [p.housenumber, p.street, p.district ?? p.locality, p.city, p.postcode].filter(Boolean).join(", ") || undefined;
    out.push({ id: `osm-${p.osm_type}-${p.osm_id}`, name, kind, lat: fLat, lng: fLng, distanceKm: d, address, source: "osm" });
  }
  return dedupe(out);
}

/** Animal hospitals are tagged like human ones in OSM; keep them out of an emergency list. */
export const isVeterinary = (name: string) => /veterinar|\bvet\b|\bpet\b|animal|pashu/i.test(name);

const normName = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();

/** Merge entries that are the same place mapped twice (same name, same type, within 250 m). */
export function dedupe(list: Facility[]): Facility[] {
  const kept: Facility[] = [];
  for (const f of [...list].sort((a, b) => a.distanceKm - b.distanceKm)) {
    const twin = kept.find((k) => k.kind === f.kind && normName(k.name) === normName(f.name) && haversineKm(k.lat, k.lng, f.lat, f.lng) < 0.25);
    if (twin) {
      twin.phone ??= f.phone; twin.address ??= f.address; twin.emergency ??= f.emergency; twin.website ??= f.website;
      if (twin.name === twin.name.toLowerCase() && f.name !== f.name.toLowerCase()) twin.name = f.name;
      continue;
    }
    kept.push({ ...f });
  }
  return kept;
}

/** Facilities near a point: Overpass (richest data: phones, 24x7 flags) with Photon as backup. */
export async function fetchOsmFacilities(lat: number, lng: number, radiusKm: number, headers: Record<string, string> = {}) {
  try {
    return await overpassFirstSuccess(lat, lng, radiusKm, headers);
  } catch (overpassErr) {
    try {
      return await photonNearby(lat, lng, radiusKm, headers);
    } catch (photonErr) {
      throw new Error(`${(overpassErr as Error).message} || ${(photonErr as Error).message}`);
    }
  }
}

/** Place / PIN-code search, India only. Photon first, Nominatim as backup. */
export async function geocodeIndia(q: string, headers: Record<string, string> = {}): Promise<Place[]> {
  const query = q.trim();
  if (!query) return [];
  try {
    // Photon: bounding box limited to India
    const b = INDIA_BOUNDS;
    const url = `https://photon.komoot.io/api/?q=${encodeURIComponent(query)}&limit=6&lang=en&bbox=${b.minLng},${b.minLat},${b.maxLng},${b.maxLat}`;
    const res = await withTimeout(url, { headers }, 8000);
    if (res.ok) {
      const json = (await res.json()) as { features?: Array<{ geometry: { coordinates: [number, number] }; properties: Record<string, string> }> };
      const places = (json.features ?? [])
        .filter((f) => (f.properties.countrycode ?? "IN").toUpperCase() === "IN")
        .map((f) => {
          const p = f.properties;
          const label = [p.name, p.district ?? p.county, p.city !== p.name ? p.city : undefined, p.state, p.postcode].filter(Boolean).join(", ");
          return { label, lat: f.geometry.coordinates[1], lng: f.geometry.coordinates[0] };
        });
      if (places.length) return places;
    }
  } catch { /* fall through to Nominatim */ }
  const url = `https://nominatim.openstreetmap.org/search?format=jsonv2&countrycodes=in&limit=6&q=${encodeURIComponent(query)}`;
  const res = await withTimeout(url, { headers }, 8000);
  if (!res.ok) throw new Error(`Place search failed (${res.status})`);
  const json = (await res.json()) as Array<{ display_name: string; lat: string; lon: string }>;
  return json.map((r) => ({ label: r.display_name, lat: Number(r.lat), lng: Number(r.lon) }));
}

/** Human-readable name for a GPS point (best effort). */
export async function reverseGeocode(lat: number, lng: number, headers: Record<string, string> = {}): Promise<string | null> {
  try {
    const res = await withTimeout(`https://photon.komoot.io/reverse?lat=${lat}&lon=${lng}&lang=en`, { headers }, 6000);
    if (res.ok) {
      const json = (await res.json()) as { features?: Array<{ properties: Record<string, string> }> };
      const p = json.features?.[0]?.properties;
      if (p) return [p.name ?? p.street, p.district ?? p.city, p.state].filter(Boolean).join(", ");
    }
  } catch { /* try nominatim */ }
  try {
    const res = await withTimeout(`https://nominatim.openstreetmap.org/reverse?format=jsonv2&zoom=14&lat=${lat}&lon=${lng}`, { headers }, 6000);
    if (res.ok) {
      const j = (await res.json()) as { address?: Record<string, string>; display_name?: string };
      const a = j.address ?? {};
      return [a.suburb ?? a.neighbourhood ?? a.village ?? a.town, a.city ?? a.state_district, a.state].filter(Boolean).join(", ") || j.display_name || null;
    }
  } catch { /* ignore */ }
  return null;
}

export const directionsUrl = (f: { lat: number; lng: number }, from?: { lat: number; lng: number }) =>
  `https://www.google.com/maps/dir/?api=1&destination=${f.lat},${f.lng}${from ? `&origin=${from.lat},${from.lng}` : ""}&travelmode=driving`;

export const fmtKm = (km: number) => (km < 1 ? `${Math.round(km * 1000)} m` : `${km.toFixed(km < 10 ? 1 : 0)} km`);
