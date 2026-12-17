import { useEffect, useState } from "react";
import { Check, X, UserCog } from "lucide-react";
import { toast } from "sonner";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { supabase } from "@/integrations/supabase/client";
import { fmtRelative } from "@/lib/db-helpers";

type RoleRequest = {
  id: string;
  user_id: string;
  requested_role: string;
  organization_name: string | null;
  org_id: string | null;
  note: string | null;
  status: string;
  created_at: string;
};
type ProfileLite = { user_id: string; full_name: string | null; email: string };

const roleLabel = (r: string) => (r === "blood_bank" ? "Blood bank" : r.charAt(0).toUpperCase() + r.slice(1));

/**
 * Admin-only queue of staff access requests. Approving a request runs the
 * `apply_role_request` trigger in the database, which swaps the user's role
 * and links them to their hospital / blood bank.
 */
export function RoleRequestsPanel() {
  const [rows, setRows] = useState<RoleRequest[]>([]);
  const [people, setPeople] = useState<Record<string, ProfileLite>>({});
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<string | null>(null);

  const load = async () => {
    const { data, error } = await supabase
      .from("role_requests")
      .select("id,user_id,requested_role,organization_name,org_id,note,status,created_at")
      .eq("status", "pending")
      .order("created_at", { ascending: true });
    if (error) {
      toast.error(error.message);
      setLoading(false);
      return;
    }
    const list = (data ?? []) as RoleRequest[];
    setRows(list);
    if (list.length) {
      const { data: profs } = await supabase
        .from("profiles")
        .select("user_id,full_name,email")
        .in("user_id", list.map((r) => r.user_id));
      setPeople(Object.fromEntries((profs ?? []).map((p) => [p.user_id, p as ProfileLite])));
    }
    setLoading(false);
  };

  useEffect(() => {
    load();
    const ch = supabase
      .channel("role-requests")
      .on("postgres_changes", { event: "*", schema: "public", table: "role_requests" }, load)
      .subscribe();
    return () => {
      supabase.removeChannel(ch);
    };
  }, []);

  const decide = async (id: string, status: "approved" | "rejected") => {
    setBusy(id);
    const { error } = await supabase.from("role_requests").update({ status }).eq("id", id);
    setBusy(null);
    if (error) return toast.error(error.message);
    toast.success(status === "approved" ? "Access approved" : "Request declined");
    load();
  };

  return (
    <Card className="mt-6 p-5">
      <div className="mb-4 flex items-center justify-between">
        <div>
          <h3 className="flex items-center gap-2 font-display text-base font-bold">
            <UserCog className="h-4 w-4 text-primary" /> Staff access requests
          </h3>
          <p className="text-xs text-muted-foreground">
            New accounts start as patients. Approve hospital, ambulance and blood-bank staff here.
          </p>
        </div>
        <Badge variant={rows.length ? "destructive" : "secondary"}>{rows.length} pending</Badge>
      </div>
      {loading ? (
        <Skeleton className="h-24" />
      ) : rows.length === 0 ? (
        <div className="grid place-items-center py-8 text-sm text-muted-foreground">No pending requests.</div>
      ) : (
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>User</TableHead>
                <TableHead>Requested role</TableHead>
                <TableHead>Organisation</TableHead>
                <TableHead>Requested</TableHead>
                <TableHead className="text-right">Decision</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((r) => (
                <TableRow key={r.id}>
                  <TableCell>
                    <div className="font-semibold">{people[r.user_id]?.full_name ?? "—"}</div>
                    <div className="text-xs text-muted-foreground">{people[r.user_id]?.email ?? r.user_id}</div>
                  </TableCell>
                  <TableCell>
                    <Badge variant="outline">{roleLabel(r.requested_role)}</Badge>
                  </TableCell>
                  <TableCell className="text-muted-foreground">
                    {r.organization_name ?? "—"}
                    {r.note && <div className="text-xs">{r.note}</div>}
                  </TableCell>
                  <TableCell className="text-muted-foreground">{fmtRelative(r.created_at)}</TableCell>
                  <TableCell className="text-right">
                    <div className="inline-flex gap-2">
                      <Button size="sm" disabled={busy === r.id} onClick={() => decide(r.id, "approved")}>
                        <Check className="mr-1 h-3.5 w-3.5" /> Approve
                      </Button>
                      <Button size="sm" variant="outline" disabled={busy === r.id} onClick={() => decide(r.id, "rejected")}>
                        <X className="mr-1 h-3.5 w-3.5" /> Decline
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}
    </Card>
  );
}
