"use client";

import { useState } from "react";
import { CheckCircle2, Droplets, HeartHandshake, XCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { formatKarachiTime } from "@/lib/time";
import { toast } from "sonner";

export interface PublicOutreach {
  first_name: string;
  hospital_name: string;
  blood_group: string;
  needed_by: string;
  request_status: string;
  outreach_status: string;
  expired: boolean;
}

export function PublicResponse({
  token,
  outreach,
}: {
  token: string;
  outreach: PublicOutreach;
}) {
  const [state, setState] = useState<"ready" | "accepted" | "declined" | "filled" | "expired">(
    outreach.expired ? "expired" : ["confirmed", "fulfilled"].includes(outreach.request_status) ? "filled" : "ready",
  );
  const [busy, setBusy] = useState(false);

  async function respond(answer: "accept" | "decline") {
    setBusy(true);
    try {
      const response = await fetch(`/api/outreach/${token}`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ answer }),
      });
      const result = (await response.json()) as { error?: string; state?: string };
      if (!response.ok) throw new Error(result.error ?? "Your response could not be recorded.");
      const nextState =
        result.state === "filled" || result.state === "confirmed"
          ? "filled"
          : result.state === "expired"
            ? "expired"
            : answer === "accept"
              ? "accepted"
              : "declined";
      setState(nextState);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Your response could not be recorded.");
    } finally {
      setBusy(false);
    }
  }

  const responseCopy = {
    accepted: { icon: CheckCircle2, title: "Thank you for saying yes!", text: "The coordinator has been notified. Please follow the care team’s instructions before donating." },
    declined: { icon: HeartHandshake, title: "Thank you for replying", text: "We appreciate you letting the coordinator know. Take care." },
    filled: { icon: HeartHandshake, title: "Already filled, thank you", text: "Enough donors have responded. Thank you for being ready to help." },
    expired: { icon: XCircle, title: "This link has expired", text: "Please contact the coordinator if you still want to help." },
  } as const;
  const reply = state === "ready" ? null : responseCopy[state];
  const ReplyIcon = reply?.icon;

  return (
    <Card className="overflow-hidden">
      <CardHeader className="bg-red-700 text-white">
        <p className="flex items-center gap-2 text-sm text-red-100"><Droplets size={16} /> Khoon Connect · Har boond, waqt par</p>
        <CardTitle className="mt-3 text-2xl">Assalam o Alaikum, {outreach.first_name}</CardTitle>
        <p className="text-sm text-red-100">A blood donor request needs your response.</p>
      </CardHeader>
      <CardContent className="space-y-4 p-5">
        <div className="rounded-xl bg-[var(--muted)] p-4">
          <div className="flex items-center justify-between"><span className="text-sm text-[var(--muted-foreground)]">Blood group</span><Badge tone="danger">{outreach.blood_group}</Badge></div>
          <p className="mt-3 text-sm font-semibold">{outreach.hospital_name}</p>
          <p className="mt-1 text-sm text-[var(--muted-foreground)]">Needed by {formatKarachiTime(outreach.needed_by)} · Peshawar time</p>
        </div>
        {reply && ReplyIcon ? (
          <div className="py-4 text-center"><ReplyIcon className="mx-auto text-red-700" size={32} /><h2 className="mt-3 text-xl font-bold">{reply.title}</h2><p className="mt-2 text-sm text-[var(--muted-foreground)]">{reply.text}</p></div>
        ) : state === "ready" ? (
          <>
            <p className="text-sm text-[var(--muted-foreground)]">Can you donate? Jawab dein — your reply helps us coordinate in time.</p>
            <div className="grid grid-cols-2 gap-3">
              <Button size="lg" onClick={() => respond("accept")} disabled={busy}><CheckCircle2 size={17} /> Yes, I can help</Button>
              <Button size="lg" variant="outline" onClick={() => respond("decline")} disabled={busy}><XCircle size={17} /> Not this time</Button>
            </div>
          </>
        ) : null}
        <p className="text-center text-xs text-[var(--muted-foreground)]">Your response is shared with the coordinator for this request only.</p>
      </CardContent>
    </Card>
  );
}
