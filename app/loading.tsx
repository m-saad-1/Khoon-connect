export default function Loading() {
  return (
    <div className="mx-auto max-w-7xl animate-pulse space-y-6 p-8" aria-label="Loading page">
      <div className="h-8 w-56 rounded bg-[var(--muted)]" />
      <div className="grid gap-4 md:grid-cols-3">
        {Array.from({ length: 3 }, (_, index) => (
          <div key={index} className="h-32 rounded-2xl bg-[var(--muted)]" />
        ))}
      </div>
      <div className="h-72 rounded-2xl bg-[var(--muted)]" />
    </div>
  );
}
