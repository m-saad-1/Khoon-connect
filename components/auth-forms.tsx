"use client";

import { useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { Heart, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { BLOOD_GROUPS } from "@/lib/domain";
import { PESHAWAR_AREA_NAMES } from "@/lib/areas";

export function LoginForm() {
  const router = useRouter();
  const search = useSearchParams();
  const [email, setEmail] = useState(search.get("demo") ? "demo@khoonconnect.app" : "");
  const [password, setPassword] = useState(search.get("demo") ? "KhoonDemo#2026" : "");
  const [busy, setBusy] = useState(false);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    try {
      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const result = (await response.json()) as { error?: string; role?: string };
      if (!response.ok) throw new Error(result.error ?? "Unable to sign in.");
      toast.success("Welcome back.");
      router.push(result.role === "donor" ? "/me" : "/dashboard");
      router.refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Unable to sign in.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Welcome back</CardTitle>
        <p className="text-sm text-[var(--muted-foreground)]">Sign in to coordinate a request or manage your donor profile.</p>
      </CardHeader>
      <CardContent>
        <form onSubmit={submit} className="space-y-4">
          <label className="block space-y-1.5 text-sm font-medium">
            Email address
            <Input required type="email" autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} />
          </label>
          <label className="block space-y-1.5 text-sm font-medium">
            Password
            <Input required minLength={8} type="password" autoComplete="current-password" value={password} onChange={(event) => setPassword(event.target.value)} />
          </label>
          <Button className="w-full" disabled={busy}>
            {busy ? "Signing in…" : "Sign in"}
          </Button>
        </form>
        <p className="mt-4 text-center text-sm text-[var(--muted-foreground)]">
          New donor? <Link href="/signup" className="font-semibold text-red-700 hover:underline">Create an account</Link>
        </p>
      </CardContent>
    </Card>
  );
}

export function SignupForm() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [role, setRole] = useState<"donor" | "coordinator">("donor");
  const [form, setForm] = useState<{
    full_name: string;
    email: string;
    password: string;
    phone: string;
    blood_group: string;
    date_of_birth: string;
    weight_kg: string;
    area: string;
    invite_code: string;
  }>({
    full_name: "",
    email: "",
    password: "",
    phone: "",
    blood_group: "B+" as (typeof BLOOD_GROUPS)[number],
    date_of_birth: "",
    weight_kg: "60",
    area: PESHAWAR_AREA_NAMES[0],
    invite_code: "",
  });

  function update(name: keyof typeof form, value: string) {
    setForm((current) => ({ ...current, [name]: value }));
  }

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    try {
      const response = await fetch("/api/auth/signup", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ ...form, role, weight_kg: Number(form.weight_kg) }),
      });
      const result = (await response.json()) as { error?: string };
      if (!response.ok) throw new Error(result.error ?? "Unable to create account.");
      toast.success("Your account is ready. Please sign in.");
      router.push("/login");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Unable to create account.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Join Khoon Connect</CardTitle>
        <p className="text-sm text-[var(--muted-foreground)]">Donors can register here. Coordinator accounts require an invite code.</p>
      </CardHeader>
      <CardContent>
        <form onSubmit={submit} className="space-y-4">
          <label className="block space-y-1.5 text-sm font-medium">
            Account type
            <select className="h-11 w-full rounded-xl border border-[var(--border)] bg-[var(--card)] px-3" value={role} onChange={(event) => setRole(event.target.value as "donor" | "coordinator")}>
              <option value="donor">Blood donor</option>
              <option value="coordinator">Coordinator</option>
            </select>
          </label>
          <label className="block space-y-1.5 text-sm font-medium">Full name<Input required value={form.full_name} onChange={(event) => update("full_name", event.target.value)} /></label>
          <label className="block space-y-1.5 text-sm font-medium">Email<Input required type="email" value={form.email} onChange={(event) => update("email", event.target.value)} /></label>
          <label className="block space-y-1.5 text-sm font-medium">Password<Input required type="password" minLength={10} value={form.password} onChange={(event) => update("password", event.target.value)} /></label>
          {role === "donor" ? (
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="block space-y-1.5 text-sm font-medium">Phone<Input required type="tel" value={form.phone} onChange={(event) => update("phone", event.target.value)} placeholder="+923000001234" /></label>
              <label className="block space-y-1.5 text-sm font-medium">Blood group<select className="h-11 w-full rounded-xl border border-[var(--border)] bg-[var(--card)] px-3" value={form.blood_group} onChange={(event) => update("blood_group", event.target.value)}>{BLOOD_GROUPS.map((group) => <option key={group}>{group}</option>)}</select></label>
              <label className="block space-y-1.5 text-sm font-medium">Date of birth<Input required type="date" value={form.date_of_birth} onChange={(event) => update("date_of_birth", event.target.value)} /></label>
              <label className="block space-y-1.5 text-sm font-medium">Weight (kg)<Input required type="number" min="35" max="200" value={form.weight_kg} onChange={(event) => update("weight_kg", event.target.value)} /></label>
              <label className="block space-y-1.5 text-sm font-medium sm:col-span-2">Peshawar area<select className="h-11 w-full rounded-xl border border-[var(--border)] bg-[var(--card)] px-3" value={form.area} onChange={(event) => update("area", event.target.value)}>{PESHAWAR_AREA_NAMES.map((area) => <option key={area}>{area}</option>)}</select></label>
            </div>
          ) : (
            <label className="block space-y-1.5 text-sm font-medium">Coordinator invite code<Input required value={form.invite_code} onChange={(event) => update("invite_code", event.target.value)} /></label>
          )}
          <p className="flex items-center gap-2 text-xs text-[var(--muted-foreground)]"><Heart size={14} className="text-red-700" /> Your details are shared only with coordinators and according to your consent.</p>
          <Button className="w-full" disabled={busy}>{busy ? "Creating account…" : "Create account"}</Button>
        </form>
      </CardContent>
    </Card>
  );
}

export function AuthBrand({ signup = false }: { signup?: boolean }) {
  return (
    <div className="mb-6 text-center">
      <Link href="/" className="inline-flex items-center gap-2 font-bold">
        <span className="grid size-10 place-items-center rounded-xl bg-red-700 text-white"><ShieldCheck size={23} /></span>
        Khoon Connect
      </Link>
      <p className="mt-2 text-sm text-[var(--muted-foreground)]">{signup ? "Give the gift of time." : "A safer, calmer way to coordinate blood."}</p>
    </div>
  );
}
