import Link from "next/link";
export default function NotFound() {
  return (
    <main className="mx-auto max-w-xl px-6 py-24 text-center">
      <p className="text-sm font-bold uppercase tracking-widest text-red-700">404</p>
      <h1 className="mt-3 text-3xl font-bold">This page isn’t here</h1>
      <p className="mt-2 text-[var(--muted-foreground)]">The link may have expired or the page may have moved.</p>
      <Link
        href="/"
        className="mt-6 inline-flex h-10 items-center justify-center rounded-xl bg-red-700 px-4 text-sm font-semibold text-white hover:bg-red-800"
      >
        Back to home
      </Link>
    </main>
  );
}
