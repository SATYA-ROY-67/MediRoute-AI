import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { ArrowLeft, Navigation } from "lucide-react";
import { DashboardShell } from "@/components/dashboard/DashboardShell";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { PageTransition } from "@/components/common";
import { supabase } from "@/integrations/supabase/client";
import { NearbyFinder } from "@/components/maps/NearbyFinder";

export const Route = createFileRoute("/map")({
  head: () => ({ meta: [{ title: "Live Map — MediRoute" }] }),
  component: MapPage,
});

type Hospital = { id: string; name: string; icu_beds_free: number|null; emergency_queue: number|null; is_sample: boolean };
type Bank = { id: string; name: string; city: string|null };
type AmbReq = { id: string; assigned_ambulance: string|null; pickup: string|null; destination: string|null; status: string|null; eta_min: number|null };


function MapPage() {
  const [hospitals, setHospitals] = useState<Hospital[]>([]);
  const [banks, setBanks] = useState<Bank[]>([]);
  const [ambs, setAmbs] = useState<AmbReq[]>([]);
  const [loading, setLoading] = useState(true);

  const load = async () => {
    const [{ data: h }, { data: b }, { data: a }] = await Promise.all([
      supabase.from("hospitals").select("id,name,icu_beds_free,emergency_queue,is_sample").limit(5),
      supabase.from("blood_banks").select("id,name,city").limit(3),
      supabase.from("ambulance_requests").select("id,assigned_ambulance,pickup,destination,status,eta_min").in("status", ["dispatched","en-route"]).order("created_at", { ascending: false }).limit(6),
    ]);
    setHospitals((h ?? []) as Hospital[]);
    setBanks((b ?? []) as Bank[]);
    setAmbs((a ?? []) as AmbReq[]);
    setLoading(false);
  };

  useEffect(() => {
    load();
    const ch = supabase.channel("map")
      .on("postgres_changes", { event: "*", schema: "public", table: "ambulance_requests" }, load)
      .on("postgres_changes", { event: "*", schema: "public", table: "hospitals" }, load)
      .subscribe();
    return () => { supabase.removeChannel(ch); };
  }, []);

  return (
    <DashboardShell role="patient">
      <PageTransition>
        <div className="mb-6 flex flex-wrap items-start justify-between gap-3">
          <div>
            <Link to="/dashboard/patient" className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground"><ArrowLeft className="h-3 w-3"/>Back to dashboard</Link>
            <h1 className="mt-1 font-display text-3xl font-bold tracking-tight">Live Emergency Map</h1>
            <p className="text-sm text-muted-foreground">Real hospitals, clinics and blood banks around you, plus live MediRoute dispatches.</p>
          </div>
        </div>

        <NearbyFinder mapHeight={480} />

        <div className="mt-6 grid gap-6 md:grid-cols-2">
            <Card className="p-5">
              <h3 className="font-display text-sm font-bold">MediRoute hospital directory</h3>
              {loading ? <Skeleton className="mt-3 h-24"/> : (
                <div className="mt-3 space-y-2">
                  {hospitals.slice(0,4).map(h => (
                    <div key={h.id} className="flex items-center justify-between rounded-lg border border-border p-3">
                      <div>
                        <div className="text-sm font-semibold">{h.name}</div>
                        <div className="text-xs text-muted-foreground">{h.icu_beds_free ?? 0} ICU · Queue {h.emergency_queue ?? 0}</div>
                      </div>
                      <Badge variant="secondary" className="text-[10px]"><Navigation className="mr-1 h-3 w-3"/>{h.is_sample ? "Sample data" : "Live"}</Badge>
                    </div>
                  ))}
                </div>
              )}
            </Card>
            <Card className="p-5">
              <h3 className="font-display text-sm font-bold">Active ambulances</h3>
              {loading ? <Skeleton className="mt-3 h-24"/> : ambs.length === 0 ? (
                <div className="mt-3 text-xs text-muted-foreground">No active dispatches.</div>
              ) : (
                <div className="mt-3 space-y-2">
                  {ambs.slice(0,4).map(a => (
                    <div key={a.id} className="flex items-center justify-between rounded-lg border border-border p-3">
                      <div>
                        <div className="text-sm font-semibold">{a.assigned_ambulance ?? "AMB"}</div>
                        <div className="text-xs text-muted-foreground">{a.pickup ?? "?"} → {a.destination ?? "?"}</div>
                      </div>
                      <Badge className="bg-destructive text-destructive-foreground text-[10px]">{a.eta_min ?? "—"} min</Badge>
                    </div>
                  ))}
                </div>
              )}
            </Card>
        </div>
      </PageTransition>
    </DashboardShell>
  );
}
