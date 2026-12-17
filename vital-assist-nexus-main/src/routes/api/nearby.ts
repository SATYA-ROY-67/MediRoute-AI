import { createFileRoute } from "@tanstack/react-router";
import { fetchOsmFacilities, roundCoord, type Facility } from "@/lib/nearby";

// Per-instance memory cache (Vercel's CDN also caches via Cache-Control below).
const cache = new Map<string, { at: number; data: Facility[] }>();
const TTL_MS = 30 * 60 * 1000;
const UA = { "User-Agent": "MediRoute-AI/1.0 (emergency healthcare locator; github.com/SATYA-ROY-67/MediRoute-AI)" };

const json = (body: unknown, status = 200, cacheSeconds = 0) =>
  new Response(JSON.stringify(body), {
    status,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": cacheSeconds ? `public, s-maxage=${cacheSeconds}, stale-while-revalidate=86400` : "no-store",
    },
  });

/** GET /api/nearby?lat=..&lng=..&radius=km — hospitals, clinics, blood banks, pharmacies from OpenStreetMap. */
export const Route = createFileRoute("/api/nearby")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const u = new URL(request.url);
        const latRaw = u.searchParams.get("lat"), lngRaw = u.searchParams.get("lng");
        const lat = latRaw ? Number(latRaw) : NaN;
        const lng = lngRaw ? Number(lngRaw) : NaN;
        const radius = Math.min(25, Math.max(1, Number(u.searchParams.get("radius") ?? 5) || 5));
        if (!Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) {
          return json({ error: "lat and lng are required" }, 400);
        }
        const rLat = roundCoord(lat), rLng = roundCoord(lng);
        const key = `${rLat},${rLng},${radius}`;
        const hit = cache.get(key);
        if (hit && Date.now() - hit.at < TTL_MS) return json({ facilities: hit.data, cached: true }, 200, 1800);
        try {
          const data = await fetchOsmFacilities(rLat, rLng, radius, UA);
          cache.set(key, { at: Date.now(), data });
          if (cache.size > 500) cache.delete(cache.keys().next().value as string);
          return json({ facilities: data, cached: false }, 200, 1800);
        } catch (e) {
          const detail = e instanceof Error ? e.message : String(e);
          console.error("[api/nearby]", detail);
          return json({ error: "Map data servers are busy. Try again in a moment.", detail }, 502);
        }
      },
    },
  },
});
