import { Suspense } from "react";
import AuthLoginForm from "@/components/auth/AuthLoginForm";
import Spinner from "@/components/ui/Spinner";

export const metadata = {
  title: "Customer sign in | Lurnexa",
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

async function CustomerLoginContent({ searchParams }) {
  const params = await searchParams;
  const returnUrl =
    typeof params?.returnUrl === "string" ? params.returnUrl : "";

  return <AuthLoginForm audience="customer" returnUrl={returnUrl} />;
}

export default function LoginPage({ searchParams }) {
  return (
    <Suspense fallback={<LoginFallback />}>
      <CustomerLoginContent searchParams={searchParams} />
    </Suspense>
  );
}
