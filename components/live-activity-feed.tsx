"use client";

import { useEffect, useState } from "react";
import { Activity, Radio } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState } from "@/components/empty-state";
import { getBrowserSupabase } from "@/lib/supabase/browser";
import { formatKarachiTime } from "@/lib/time";

type EventItem = {
  id: string;
  title: string;
  detail: string;
  type: string;
  created_at: string;
};

export function LiveActivityFeed({ initialEvents }: { initialEvents: EventItem[] }) {
  const [events, setEvents] = useState(initialEvents);

  useEffect(() => {
    const supabase = getBrowserSupabase();
    if (!supabase) return;
    const channel = supabase
      .channel("agent-activity-feed")
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "agent_events" },
        (payload) => {
          const next = payload.new as EventItem;
          setEvents((current) => [next, ...current].slice(0, 30));
        },
      )
      .subscribe();
    return () => {
      void supabase.removeChannel(channel);
    };
  }, []);

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between">
        <div>
          <CardTitle className="flex items-center gap-2">
            <Activity size={18} className="text-red-700" /> Agent activity
          </CardTitle>
          <p className="mt-1 text-xs text-[var(--muted-foreground)]">
            Decisions and updates appear live
          </p>
        </div>
        <span className="flex items-center gap-1 text-xs text-emerald-700">
          <Radio size={14} /> Realtime
        </span>
      </CardHeader>
      <CardContent>
        {events.length === 0 ? (
          <EmptyState
            title="No activity yet"
            description="When the agent matches a request or sends an outreach wave, the decision will appear here."
          />
        ) : (
          <ol className="max-h-[26rem] space-y-4 overflow-auto">
            {events.map((event) => (
              <li key={event.id} className="flex gap-3 border-b border-[var(--border)] pb-4 last:border-0">
                <span className="mt-1 size-2 shrink-0 rounded-full bg-red-600" />
                <div className="min-w-0">
                  <p className="text-sm font-semibold">{event.title}</p>
                  <p className="mt-0.5 text-sm text-[var(--muted-foreground)]">{event.detail}</p>
                  <time className="mt-1 block text-xs text-[var(--muted-foreground)]">
                    {formatKarachiTime(event.created_at)}
                  </time>
                </div>
              </li>
            ))}
          </ol>
        )}
      </CardContent>
    </Card>
  );
}
