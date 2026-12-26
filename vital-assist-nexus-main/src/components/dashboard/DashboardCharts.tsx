import { Area, AreaChart, Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Card } from "@/components/ui/card";
import { useEffect, useState } from "react";
import { format, startOfDay, subDays } from "date-fns";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth";

type Day = { key: string; day: string };

/** The last 7 calendar days, oldest first. */
function lastSevenDays(): Day[] {
  return Array.from({ length: 7 }, (_, i) => {
    const d = subDays(new Date(), 6 - i);
    return { key: format(d, "yyyy-MM-dd"), day: format(d, "EEE") };
  });
}
const dayKey = (iso: string) => format(new Date(iso), "yyyy-MM-dd");
const since = () => startOfDay(subDays(new Date(), 6)).toISOString();

type SosRow = { created_at: string; priority: string };

/** SOS requests from the last 7 days. The database only returns rows the signed-in role may see. */
function useRecentSos() {
  const [rows, setRows] = useState<SosRow[]>([]);
  useEffect(() => {
    let alive = true;
    const load = () => supabase.from("sos_requests").select("created_at,priority").gte("created_at", since())
      .then(({ data }) => { if (alive) setRows((data ?? []) as SosRow[]); });
    load();
    const ch = supabase.channel("charts-sos:" + Math.random().toString(36).slice(2))
      .on("postgres_changes", { event: "*", schema: "public", table: "sos_requests" }, load).subscribe();
    return () => { alive = false; supabase.removeChannel(ch); };
  }, []);
  return rows;
}

function NoData({ text }: { text: string }) {
  return <div className="grid h-56 place-items-center text-center text-sm text-muted-foreground">{text}</div>;
}

/** SOS requests per day, counted from the database. */
export function SosVolumeChart() {
  const rows = useRecentSos();
  const data = lastSevenDays().map((d) => ({ day: d.day, value: rows.filter((r) => dayKey(r.created_at) === d.key).length }));
  return <TrendCard title="SOS requests per day" value={String(rows.length)} unit=" total" data={data} empty={rows.length === 0 ? "No SOS requests in the last 7 days." : null} />;
}

/** Average heart rate per day, from the signed-in patient's own triage reports. */
export function VitalsChart() {
  const { user } = useAuth();
  const [rows, setRows] = useState<{ created_at: string; hr: number }[]>([]);
  useEffect(() => {
    if (!user) return;
    let alive = true;
    supabase.from("triage_reports").select("created_at,vitals").eq("user_id", user.id).gte("created_at", since()).order("created_at")
      .then(({ data }) => {
        if (!alive) return;
        setRows((data ?? []).map((r) => ({ created_at: r.created_at, hr: Number((r.vitals as { hr?: number } | null)?.hr) })).filter((r) => r.hr > 0));
      });
    return () => { alive = false; };
  }, [user?.id]);
  const data = lastSevenDays().map((d) => {
    const hrs = rows.filter((r) => dayKey(r.created_at) === d.key).map((r) => r.hr);
    return { day: d.day, value: hrs.length ? Math.round(hrs.reduce((a, b) => a + b, 0) / hrs.length) : null };
  });
  return <TrendCard title="Heart rate from triage reports" value={rows.length ? String(rows[rows.length - 1].hr) : "—"} unit={rows.length ? " bpm latest" : ""} data={data} empty={rows.length === 0 ? "No vitals yet. Run a triage to start your trend." : null} />;
}

function TrendCard({ title, value, unit, data, empty }: { title: string; value: string; unit: string; data: { day: string; value: number | null }[]; empty: string | null }) {
  return (
    <Card className="p-5">
      <div className="mb-4 flex items-center justify-between">
        <div>
          <h3 className="font-display text-base font-bold">{title}</h3>
          <p className="text-xs text-muted-foreground">Last 7 days</p>
        </div>
        <div className="text-right">
          <div className="font-display text-2xl font-bold gradient-text">{value}<span className="text-sm">{unit}</span></div>
        </div>
      </div>
      {empty ? <NoData text={empty} /> : (
      <div className="h-56">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={data}>
            <defs>
              <linearGradient id="rt" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="var(--color-primary)" stopOpacity={0.4} />
                <stop offset="100%" stopColor="var(--color-primary)" stopOpacity={0} />
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border)" vertical={false} />
            <XAxis dataKey="day" stroke="var(--color-muted-foreground)" fontSize={12} tickLine={false} axisLine={false} />
            <YAxis allowDecimals={false} stroke="var(--color-muted-foreground)" fontSize={12} tickLine={false} axisLine={false} />
            <Tooltip contentStyle={{ background: "var(--color-card)", border: "1px solid var(--color-border)", borderRadius: 12 }} />
            <Area type="monotone" dataKey="value" connectNulls dot={{ r: 3 }} stroke="var(--color-primary)" strokeWidth={2.5} fill="url(#rt)" />
          </AreaChart>
        </ResponsiveContainer>
      </div>
      )}
    </Card>
  );
}

/** SOS requests per day split by priority, counted from the database. */
export function CasesChart() {
  const rows = useRecentSos();
  const casesData = lastSevenDays().map((d) => {
    const day = rows.filter((r) => dayKey(r.created_at) === d.key);
    const n = (p: string) => day.filter((r) => r.priority === p).length;
    return { day: d.day, critical: n("critical"), high: n("high"), moderate: n("moderate"), low: n("low") };
  });
  return (
    <Card className="p-5">
      <div className="mb-4">
        <h3 className="font-display text-base font-bold">Cases by severity</h3>
        <p className="text-xs text-muted-foreground">Last 7 days</p>
      </div>
      {rows.length === 0 ? <NoData text="No cases in the last 7 days." /> : (
      <div className="h-56">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={casesData}>
            <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border)" vertical={false} />
            <XAxis dataKey="day" stroke="var(--color-muted-foreground)" fontSize={12} tickLine={false} axisLine={false} />
            <YAxis allowDecimals={false} stroke="var(--color-muted-foreground)" fontSize={12} tickLine={false} axisLine={false} />
            <Tooltip contentStyle={{ background: "var(--color-card)", border: "1px solid var(--color-border)", borderRadius: 12 }} />
            <Bar dataKey="critical" stackId="a" fill="var(--color-destructive)" radius={[0, 0, 0, 0]} />
            <Bar dataKey="high" stackId="a" fill="var(--color-primary)" />
            <Bar dataKey="moderate" stackId="a" fill="var(--color-warning)" />
            <Bar dataKey="low" stackId="a" fill="var(--color-accent)" radius={[6, 6, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </div>
      )}
      <div className="mt-3 flex flex-wrap gap-3 text-xs">
        <Legend color="var(--color-destructive)" label="Critical" />
        <Legend color="var(--color-primary)" label="High" />
        <Legend color="var(--color-warning)" label="Moderate" />
        <Legend color="var(--color-accent)" label="Low" />
      </div>
    </Card>
  );
}

function Legend({ color, label }: { color: string; label: string }) {
  return <span className="inline-flex items-center gap-1.5 text-muted-foreground"><span className="h-2.5 w-2.5 rounded-full" style={{ background: color }} />{label}</span>;
}
