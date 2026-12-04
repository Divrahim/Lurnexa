import { Suspense } from "react";
import AuthLoginForm from "@/components/auth/AuthLoginForm";
import Spinner from "@/components/ui/Spinner";

export const metadata = {
  title: "Staff sign in | Lurnexa",
  robots: { index: false },
};

function LoginFallback() {
  return (
    <main className="storefront-state-page">
      <section className="storefront-state" role="status" aria-live="polite">
        <Spinner size="lg" label={null} />
        <p className="text-16px font-semibold text-primary">
          Preparing secure sign-in…
        </p>
      </section>
    </main>
  );
}

async function AdminLoginContent({ searchParams }) {
  const params = await searchParams;
  const returnUrl =
    typeof params?.returnUrl === "string" ? params.returnUrl : "";

  return <AuthLoginForm audience="admin" returnUrl={returnUrl} />;
}

export default function AdminLoginPage({ searchParams }) {
  return (
    <Suspense fallback={<LoginFallback />}>
      <AdminLoginContent searchParams={searchParams} />
    </Suspense>
  );
}
