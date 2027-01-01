import { useEffect, useState } from "react";
import { Check, Mail, Reply } from "lucide-react";
import { toast } from "sonner";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { supabase } from "@/integrations/supabase/client";
import { topicLabel } from "@/constants/contact";
import { fmtRelative } from "@/lib/db-helpers";

type Message = {
  id: string;
  name: string;
  email: string;
  organization: string | null;
  topic: string;
  message: string;
  status: string;
  created_at: string;
};

/** Admin-only inbox for the public contact form. The database refuses reads from anyone else. */
export function ContactMessagesPanel() {
  const [rows, setRows] = useState<Message[]>([]);
  const [state, setState] = useState<"loading" | "ready" | "error">("loading");

  const load = async () => {
    const { data, error } = await supabase
      .from("contact_messages")
      .select("id,name,email,organization,topic,message,status,created_at")
      .order("created_at", { ascending: false })
      .limit(20);
    setRows((data ?? []) as Message[]);
    setState(error ? "error" : "ready");
  };
  useEffect(() => {
    load();
  }, []);

  const markRead = async (id: string) => {
    const { error } = await supabase
      .from("contact_messages")
      .update({ status: "read" })
      .eq("id", id);
    if (error) return toast.error(error.message);
    load();
  };

  const unread = rows.filter((r) => r.status === "new").length;

  return (
    <Card className="mt-6 p-5">
      <div className="mb-4 flex items-center justify-between">
        <div>
          <h3 className="flex items-center gap-2 font-display text-base font-bold">
            <Mail className="h-4 w-4 text-primary" /> Contact messages
          </h3>
          <p className="text-xs text-muted-foreground">Latest 20 from the contact page.</p>
        </div>
        <Badge variant={unread ? "destructive" : "secondary"}>{unread} unread</Badge>
      </div>
      {state === "loading" ? (
        <Skeleton className="h-24" />
      ) : state === "error" ? (
        <div className="grid place-items-center gap-3 py-8 text-sm text-muted-foreground">
          Messages couldn't be loaded.
          <Button size="sm" variant="outline" onClick={load}>
            Try again
          </Button>
        </div>
      ) : rows.length === 0 ? (
        <div className="grid place-items-center py-8 text-sm text-muted-foreground">
          No messages yet.
        </div>
      ) : (
        <ul className="divide-y divide-border">
          {rows.map((m) => (
            <li key={m.id} className="flex flex-wrap items-start justify-between gap-3 py-4">
              <div className="min-w-0 flex-1 basis-72">
                <div className="flex flex-wrap items-center gap-2 text-sm">
                  <span className={m.status === "new" ? "font-bold" : "font-medium"}>{m.name}</span>
                  <Badge variant="outline">{topicLabel(m.topic)}</Badge>
                  <span className="text-xs text-muted-foreground">{fmtRelative(m.created_at)}</span>
                </div>
                <div className="break-all text-xs text-muted-foreground">
                  {m.email}
                  {m.organization && `, ${m.organization}`}
                </div>
                <p className="mt-2 whitespace-pre-wrap break-words text-sm">{m.message}</p>
              </div>
              <div className="flex gap-2">
                <Button asChild size="sm" variant="outline">
                  <a
                    href={`mailto:${encodeURIComponent(m.email)}?subject=${encodeURIComponent("Re: your message to MediRoute")}`}
                  >
                    <Reply className="mr-1 h-3.5 w-3.5" /> Reply
                  </a>
                </Button>
                {m.status === "new" && (
                  <Button size="sm" onClick={() => markRead(m.id)}>
                    <Check className="mr-1 h-3.5 w-3.5" /> Mark read
                  </Button>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
