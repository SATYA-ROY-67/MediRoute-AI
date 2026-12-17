import { useEffect, useState } from "react";
import { BadgeCheck, Clock, ShieldPlus } from "lucide-react";
import { toast } from "sonner";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth";
import { fmtRelative } from "@/lib/db-helpers";

type StaffRole = "hospital" | "ambulance" | "blood_bank";
type Org = { id: string; name: string };
type Req = { id: string; requested_role: string; status: string; organization_name: string | null; created_at: string };

const ROLE_LABEL: Record<StaffRole, string> = { hospital: "Hospital staff", ambulance: "Ambulance crew", blood_bank: "Blood bank staff" };

/**
 * Lets a patient account ask for staff access (useful after Google sign-in,
 * which can't carry a role choice). Admins approve it from their dashboard.
 */
export function RequestAccessCard() {
  const { user } = useAuth();
  const [latest, setLatest] = useState<Req | null>(null);
  const [role, setRole] = useState<StaffRole>("hospital");
  const [hospitals, setHospitals] = useState<Org[]>([]);
  const [banks, setBanks] = useState<Org[]>([]);
  const [orgId, setOrgId] = useState<string>("");
  const [orgName, setOrgName] = useState("");
  const [sending, setSending] = useState(false);

  const load = async () => {
    if (!user) return;
    const [{ data: r }, { data: h }, { data: b }] = await Promise.all([
      supabase.from("role_requests").select("id,requested_role,status,organization_name,created_at")
        .eq("user_id", user.id).order("created_at", { ascending: false }).limit(1).maybeSingle(),
      supabase.from("hospitals").select("id,name").order("name"),
      supabase.from("blood_banks").select("id,name").order("name"),
    ]);
    setLatest((r as Req) ?? null);
    setHospitals((h ?? []) as Org[]);
    setBanks((b ?? []) as Org[]);
  };

  useEffect(() => { load(); }, [user?.id]);

  if (!user || user.role !== "patient") return null;

  const orgs = role === "blood_bank" ? banks : role === "hospital" ? hospitals : [];

  const submit = async () => {
    const chosen = orgs.find((o) => o.id === orgId);
    const name = chosen?.name ?? orgName.trim();
    if (!name) return toast.error("Tell us which organisation you work for.");
    setSending(true);
    const { error } = await supabase.from("role_requests").insert({
      user_id: user.id, requested_role: role, org_id: chosen?.id ?? null, organization_name: name,
    });
    setSending(false);
    if (error) return toast.error(error.message.includes("uq_role_request_pending") ? "You already have a request waiting for review." : error.message);
    toast.success("Request sent — an admin will review it.");
    load();
  };

  if (latest?.status === "pending") {
    return (
      <Card className="mt-6 flex items-start gap-3 p-5">
        <Clock className="mt-0.5 h-5 w-5 text-warning" />
        <div>
          <div className="font-display font-bold">Staff access pending review</div>
          <p className="text-sm text-muted-foreground">
            You asked for <b>{latest.requested_role.replace("_", " ")}</b> access
            {latest.organization_name ? ` at ${latest.organization_name}` : ""} {fmtRelative(latest.created_at)}. You'll get a notification once an admin decides.
          </p>
        </div>
      </Card>
    );
  }

  return (
    <Card className="mt-6 p-5">
      <div className="mb-4 flex items-center justify-between">
        <div>
          <h3 className="flex items-center gap-2 font-display text-base font-bold">
            <ShieldPlus className="h-4 w-4 text-primary" /> Work at a hospital, ambulance service or blood bank?
          </h3>
          <p className="text-xs text-muted-foreground">Request staff access. An admin verifies every request before it's granted.</p>
        </div>
        {latest?.status === "rejected" && <Badge variant="outline">Last request declined</Badge>}
        {latest?.status === "approved" && <Badge variant="secondary"><BadgeCheck className="mr-1 h-3 w-3" />Approved — sign in again</Badge>}
      </div>
      <div className="grid gap-3 md:grid-cols-3">
        <div className="space-y-1.5">
          <Label>Role</Label>
          <Select value={role} onValueChange={(v) => { setRole(v as StaffRole); setOrgId(""); }}>
            <SelectTrigger><SelectValue /></SelectTrigger>
            <SelectContent>
              {(Object.keys(ROLE_LABEL) as StaffRole[]).map((r) => <SelectItem key={r} value={r}>{ROLE_LABEL[r]}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-1.5">
          <Label>Organisation</Label>
          {orgs.length ? (
            <Select value={orgId} onValueChange={setOrgId}>
              <SelectTrigger><SelectValue placeholder="Choose…" /></SelectTrigger>
              <SelectContent>{orgs.map((o) => <SelectItem key={o.id} value={o.id}>{o.name}</SelectItem>)}</SelectContent>
            </Select>
          ) : (
            <Input placeholder="e.g. 108 Ambulance Ludhiana" value={orgName} onChange={(e) => setOrgName(e.target.value)} />
          )}
        </div>
        <div className="flex items-end">
          <Button className="w-full" disabled={sending} onClick={submit}>{sending ? "Sending…" : "Request access"}</Button>
        </div>
      </div>
    </Card>
  );
}
