import { AuthBrand, SignupForm } from "@/components/auth-forms";

export default function SignupPage() {
  return (
    <main className="grid min-h-screen place-items-center px-4 py-12">
      <div className="w-full max-w-xl">
        <AuthBrand signup />
        <SignupForm />
      </div>
    </main>
  );
}
