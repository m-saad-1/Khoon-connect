"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Play, RotateCw } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";

export function PatientActions({ patientId }: { patientId: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  async function run(action: "rotation" | "trigger") {
    setBusy(true);
    try {
      const response = await fetch(`/api/patients/${patientId}/${action}`, { method: "POST" });
      const result = (await response.json()) as { error?: string; id?: string; created?: number; warning?: string };
      if (!response.ok) throw new Error(result.error ?? "Action failed.");
      if (action === "trigger" && result.id) {
        toast.success("Transfusion request started.");
        router.push(`/requests/${result.id}`);
        return;
      }
      toast.success(`${result.created ?? 0} rotation slots planned.`);
      router.refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Action failed.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-wrap gap-2">
      <Button onClick={() => run("rotation")} disabled={busy}><RotateCw size={15} /> Plan rotation</Button>
      <Button variant="outline" onClick={() => run("trigger")} disabled={busy}><Play size={15} /> Trigger next transfusion now</Button>
    </div>
  );
}
