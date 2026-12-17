import { createFileRoute } from "@tanstack/react-router";
import { geocodeIndia, reverseGeocode } from "@/lib/nearby";

const UA = { "User-Agent": "MediRoute-AI/1.0 (emergency healthcare locator; github.com/SATYA-ROY-67/MediRoute-AI)" };
const json = (body: unknown, status = 200, cacheSeconds = 0) =>
  new Response(JSON.stringify(body), {
    status,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": cacheSeconds ? `public, s-maxage=${cacheSeconds}, stale-while-revalidate=604800` : "no-store",
    },
  });

/**
 * GET /api/geocode?q=Ludhiana        → matching places in India
 * GET /api/geocode?lat=..&lng=..     → readable name for a GPS point
 */
export const Route = createFileRoute("/api/geocode")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const u = new URL(request.url);
        const q = (u.searchParams.get("q") ?? "").slice(0, 120);
        try {
          if (q) return json({ places: await geocodeIndia(q, UA) }, 200, 86400);
          const latRaw = u.searchParams.get("lat"), lngRaw = u.searchParams.get("lng");
          const lat = latRaw ? Number(latRaw) : NaN;
          const lng = lngRaw ? Number(lngRaw) : NaN;
          if (!Number.isFinite(lat) || !Number.isFinite(lng)) return json({ error: "Provide q, or lat and lng" }, 400);
          return json({ label: await reverseGeocode(lat, lng, UA) }, 200, 86400);
        } catch (e) {
          console.error("[api/geocode]", e);
          return json({ error: "Place search is unavailable right now." }, 502);
        }
      },
    },
  },
});
