import { Suspense } from "react";
import { AuthBrand, LoginForm } from "@/components/auth-forms";

export default function LoginPage() {
  return (
    <main className="grid min-h-screen place-items-center px-4 py-12">
      <div className="w-full max-w-md">
        <AuthBrand />
        <Suspense fallback={<div className="h-72 animate-pulse rounded-2xl bg-[var(--muted)]" />}>
          <LoginForm />
        </Suspense>
      </div>
    </main>
  );
}
