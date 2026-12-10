"use client";

import { Button } from "@/components/ui/button";

export default function ErrorPage({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <main className="mx-auto max-w-xl px-6 py-24 text-center">
      <h1 className="text-2xl font-bold">We couldn’t load this page</h1>
      <p className="mt-2 text-[var(--muted-foreground)]">
        Please try again. Your saved request data has not been changed.
      </p>
      <Button className="mt-6" onClick={reset}>Try again</Button>
    </main>
  );
}
