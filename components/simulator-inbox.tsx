"use client";

import { useEffect } from "react";
import { Check, Mail, MessageSquareText, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { getBrowserSupabase } from "@/lib/supabase/browser";
import { useRouter } from "next/navigation";

export interface SimulatorMessage {
  id: string;
  donor_id: string;
  donor_name: string;
  area: string;
  request_id: string;
  body: string;
  channel: "simulator" | "whatsapp";
  status: "queued" | "sent" | "failed";
  created_at: string;
  response_token: string | null;
  outreach_status: string | null;
}

export function SimulatorInbox({ initialMessages }: { initialMessages: SimulatorMessage[] }) {
  const messages = initialMessages;
  const router = useRouter();

  useEffect(() => {
    const supabase = getBrowserSupabase();
    if (!supabase) return;
    const channel = supabase
      .channel("simulator-inbox")
      .on("postgres_changes", { event: "*", schema: "public", table: "messages" }, () => router.refresh())
      .on("postgres_changes", { event: "*", schema: "public", table: "outreach" }, () => router.refresh())
      .subscribe();
    return () => {
      void supabase.removeChannel(channel);
    };
  }, [router]);

  async function respond(message: SimulatorMessage, answer: "accept" | "decline") {
    if (!message.response_token) {
      toast.error("No active response link is associated with this message.");
      return;
    }
    try {
      const response = await fetch(`/api/outreach/${message.response_token}`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ answer }),
      });
      const result = (await response.json()) as { error?: string };
      if (!response.ok) throw new Error(result.error ?? "Could not record your response.");
      toast.success(answer === "accept" ? "Donor accepted the request." : "Donor declined the request.");
      router.refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not record your response.");
    }
  }

  const grouped = new Map<string, SimulatorMessage[]>();
  for (const message of messages) {
    const current = grouped.get(message.donor_id) ?? [];
    current.push(message);
    grouped.set(message.donor_id, current);
  }

  return grouped.size === 0 ? (
    <Card><CardContent className="p-8 text-center"><Mail className="mx-auto text-[var(--muted-foreground)]" /><p className="mt-3 font-semibold">No messages in the simulator yet</p><p className="mt-1 text-sm text-[var(--muted-foreground)]">Create a request to see the agent’s donor messages here.</p></CardContent></Card>
  ) : (
    <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
      {[...grouped.entries()].map(([donorId, donorMessages]) => {
        const donor = donorMessages[0];
        return (
          <Card key={donorId} className="overflow-hidden">
            <CardHeader className="bg-stone-900 text-white dark:bg-stone-800">
              <div className="flex items-center justify-between"><div><CardTitle className="text-base">{donor.donor_name}</CardTitle><p className="mt-1 text-xs text-stone-300">{donor.area}</p></div><span className="grid size-9 place-items-center rounded-full bg-red-700"><MessageSquareText size={17} /></span></div>
            </CardHeader>
            <CardContent className="space-y-3 p-4">
              {donorMessages.map((message) => (
                <article key={message.id} className="rounded-2xl rounded-tl-sm bg-emerald-50 p-3 text-sm text-stone-900 dark:bg-emerald-950 dark:text-stone-100">
                  <p>{message.body}</p>
                  <div className="mt-2 flex items-center justify-between text-[10px] text-stone-500 dark:text-stone-400"><span>{message.channel === "simulator" ? "SIMULATOR" : "WHATSAPP"} · {message.status}</span><Badge tone={message.outreach_status === "accepted" ? "success" : message.outreach_status === "declined" ? "muted" : "warning"}>{message.outreach_status ?? "pending"}</Badge></div>
                  {["queued", "sent"].includes(message.outreach_status ?? "") && message.response_token && (
                    <div className="mt-3 flex gap-2">
                      <Button size="sm" onClick={() => respond(message, "accept")}><Check size={14} /> Accept</Button>
                      <Button size="sm" variant="outline" onClick={() => respond(message, "decline")}><X size={14} /> Decline</Button>
                    </div>
                  )}
                </article>
              ))}
            </CardContent>
          </Card>
        );
      })}
    </div>
  );
}
