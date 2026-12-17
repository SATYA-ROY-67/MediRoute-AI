import { supabase } from "@/integrations/supabase/client";
import {
  fetchOsmFacilities, geocodeIndia, reverseGeocode, haversineKm, roundCoord,
  type Facility, type Place,
} from "@/lib/nearby";

/** Facilities near a point: our cached API first, then OpenStreetMap directly from the browser. */
async function osmNearby(lat: number, lng: number, radiusKm: number): Promise<{ list: Facility[]; degraded: boolean }> {
  try {
    const res = await fetch(`/api/nearby?lat=${roundCoord(lat)}&lng=${roundCoord(lng)}&radius=${radiusKm}`);
    if (res.ok) {
      const j = (await res.json()) as { facilities: Facility[] };
      // API distances are measured from the rounded point; recompute from the exact one.
      return { list: j.facilities.map((f) => ({ ...f, distanceKm: haversineKm(lat, lng, f.lat, f.lng) })), degraded: false };
    }
  } catch { /* fall back below */ }
  try {
    return { list: await fetchOsmFacilities(lat, lng, radiusKm), degraded: false };
  } catch {
    return { list: [], degraded: true };
  }
}

/** Hospitals and blood banks registered on MediRoute (carry live bed / stock data). */
async function medirouteNearby(lat: number, lng: number, radiusKm: number): Promise<Facility[]> {
  const [{ data: h }, { data: b }] = await Promise.all([
    supabase.from("hospitals").select("id,name,address,phone,lat,lng,icu_beds_free,general_beds_free,is_sample"),
    supabase.from("blood_banks").select("id,name,city,phone,lat,lng,is_sample"),
  ]);
  const out: Facility[] = [];
  for (const x of h ?? []) {
    if (x.lat == null || x.lng == null) continue;
    const d = haversineKm(lat, lng, Number(x.lat), Number(x.lng));
    if (d <= radiusKm) out.push({
      id: `mr-h-${x.id}`, name: x.name, kind: "hospital", lat: Number(x.lat), lng: Number(x.lng), distanceKm: d,
      address: x.address ?? undefined, phone: x.phone ?? undefined, emergency: true, source: "mediroute",
      icuFree: x.icu_beds_free, bedsFree: x.general_beds_free, isSample: x.is_sample,
    });
  }
  for (const x of b ?? []) {
    if (x.lat == null || x.lng == null) continue;
    const d = haversineKm(lat, lng, Number(x.lat), Number(x.lng));
    if (d <= radiusKm) out.push({
      id: `mr-b-${x.id}`, name: x.name, kind: "blood_bank", lat: Number(x.lat), lng: Number(x.lng), distanceKm: d,
      address: x.city ?? undefined, phone: x.phone ?? undefined, source: "mediroute", isSample: x.is_sample,
    });
  }
  return out;
}

const firstWord = (s: string) => s.toLowerCase().replace(/[^a-z0-9 ]/g, " ").split(" ").find((w) => w.length > 2) ?? "";

/** OSM + MediRoute, de-duplicated (MediRoute entry wins), nearest first. */
export async function findNearby(lat: number, lng: number, radiusKm: number) {
  const [osm, mr] = await Promise.all([
    osmNearby(lat, lng, radiusKm),
    medirouteNearby(lat, lng, radiusKm).catch(() => [] as Facility[]),
  ]);
  const osmFiltered = osm.list.filter((o) => !mr.some((m) =>
    m.kind === o.kind && haversineKm(m.lat, m.lng, o.lat, o.lng) < 0.6 && firstWord(m.name) === firstWord(o.name)));
  const facilities = [...mr, ...osmFiltered].sort((a, b) => a.distanceKm - b.distanceKm);
  return { facilities, degraded: osm.degraded };
}

export async function searchPlaces(q: string): Promise<Place[]> {
  try {
    const res = await fetch(`/api/geocode?q=${encodeURIComponent(q)}`);
    if (res.ok) return ((await res.json()) as { places: Place[] }).places;
  } catch { /* fall back */ }
  return geocodeIndia(q);
}

export async function placeName(lat: number, lng: number): Promise<string | null> {
  try {
    const res = await fetch(`/api/geocode?lat=${roundCoord(lat)}&lng=${roundCoord(lng)}`);
    if (res.ok) return ((await res.json()) as { label: string | null }).label;
  } catch { /* fall back */ }
  return reverseGeocode(lat, lng);
}

/** Browser GPS as a promise with friendly errors. */
export function getCurrentPosition(): Promise<{ lat: number; lng: number; accuracy: number }> {
  return new Promise((resolve, reject) => {
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      reject(new Error("This browser can't share location. Search for your city or PIN code instead."));
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (p) => resolve({ lat: p.coords.latitude, lng: p.coords.longitude, accuracy: p.coords.accuracy }),
      (err) => reject(new Error(
        err.code === err.PERMISSION_DENIED
          ? "Location permission was blocked. Allow it in your browser, or search for your city or PIN code."
          : "Couldn't get your location. Search for your city or PIN code instead.",
      )),
      { enableHighAccuracy: true, timeout: 12000, maximumAge: 60000 },
    );
  });
}
