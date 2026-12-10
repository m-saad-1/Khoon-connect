"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Activity,
  Droplets,
  HeartPulse,
  Hospital,
  LayoutDashboard,
  LogOut,
  Moon,
  PlusCircle,
  Settings,
  Users,
} from "lucide-react";
import { useTheme } from "next-themes";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { getBrowserSupabase } from "@/lib/supabase/browser";
import { toast } from "sonner";

const links = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/requests/new", label: "New request", icon: PlusCircle },
  { href: "/patients", label: "Patients", icon: HeartPulse },
  { href: "/donors", label: "Donors", icon: Users },
  { href: "/simulator", label: "Simulator", icon: Activity },
  { href: "/demo", label: "Demo controls", icon: Settings },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { setTheme, resolvedTheme } = useTheme();
  const isPublic =
    pathname === "/" ||
    pathname === "/login" ||
    pathname === "/signup" ||
    pathname.startsWith("/r/");

  async function signOut() {
    const supabase = getBrowserSupabase();
    if (!supabase) {
      toast.error("Supabase is not configured. Add the public URL and key to .env.local.");
      return;
    }
    const { error } = await supabase.auth.signOut();
    if (error) {
      toast.error(error.message);
      return;
    }
    router.push("/login");
    router.refresh();
  }

  if (isPublic) return <>{children}</>;

  return (
    <div className="min-h-screen md:flex">
      <aside className="hidden w-64 shrink-0 border-r border-[var(--border)] bg-[var(--card)] px-4 py-6 md:flex md:flex-col">
        <Link href="/" className="mb-9 flex items-center gap-3 px-2">
          <span className="grid size-10 place-items-center rounded-xl bg-red-700 text-white">
            <Droplets size={23} />
          </span>
          <span>
            <span className="block font-bold">Khoon Connect</span>
            <span className="text-xs text-[var(--muted-foreground)]">Har boond, waqt par</span>
          </span>
        </Link>
        <nav className="space-y-1" aria-label="Main navigation">
          {links.map(({ href, label, icon: Icon }) => (
            <Link
              key={href}
              href={href}
              className={cn(
                "flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition",
                pathname === href || (href !== "/dashboard" && pathname.startsWith(`${href}/`))
                  ? "bg-red-50 text-red-800 dark:bg-red-950 dark:text-red-200"
                  : "text-[var(--muted-foreground)] hover:bg-[var(--muted)] hover:text-[var(--foreground)]",
              )}
            >
              <Icon size={18} />
              {label}
            </Link>
          ))}
          <Link
            href="/me"
            className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-[var(--muted-foreground)] transition hover:bg-[var(--muted)]"
          >
            <Droplets size={18} />
            Donor profile
          </Link>
        </nav>
        <div className="mt-auto space-y-3 px-2">
          <p className="rounded-xl bg-red-50 p-3 text-xs leading-relaxed text-red-900 dark:bg-red-950 dark:text-red-100">
            LLM for language, deterministic rules for medical safety.
          </p>
          <Link href="/" className="flex items-center gap-2 text-xs text-[var(--muted-foreground)]">
            <Hospital size={15} /> Peshawar, Pakistan
          </Link>
        </div>
      </aside>
      <div className="min-w-0 flex-1">
        <header className="sticky top-0 z-20 flex h-16 items-center justify-between border-b border-[var(--border)] bg-[var(--background)]/95 px-4 backdrop-blur md:px-8">
          <Link href="/" className="flex items-center gap-2 font-bold md:hidden">
            <Droplets className="text-red-700" size={21} /> Khoon Connect
          </Link>
          <span className="hidden text-sm text-[var(--muted-foreground)] md:block">
            Blood coordination · Peshawar
          </span>
          <div className="ml-auto flex items-center gap-2">
            <Button
              type="button"
              size="icon"
              variant="ghost"
              aria-label="Toggle dark mode"
              onClick={() => setTheme(resolvedTheme === "dark" ? "light" : "dark")}
            >
              <Moon size={18} />
            </Button>
            <Button type="button" size="sm" variant="outline" onClick={signOut}>
              <LogOut size={15} /> Sign out
            </Button>
          </div>
        </header>
        <nav className="flex gap-1 overflow-x-auto border-b border-[var(--border)] bg-[var(--card)] px-3 py-2 md:hidden" aria-label="Mobile navigation">
          {links.slice(0, 5).map(({ href, label }) => (
            <Link key={href} href={href} className="whitespace-nowrap rounded-lg px-3 py-2 text-xs font-medium hover:bg-[var(--muted)]">
              {label}
            </Link>
          ))}
        </nav>
        <main className="mx-auto w-full max-w-7xl px-4 py-6 md:px-8 md:py-8">{children}</main>
      </div>
    </div>
  );
}
