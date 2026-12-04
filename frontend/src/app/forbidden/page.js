import Link from "next/link";
import EmptyState from "@/components/ui/EmptyState";
import { focusClassName } from "@/components/ui/form-control";

export const metadata = {
  title: "Access denied | Lurnexa Storefront",
  robots: { index: false },
};

export default function Forbidden() {
  return (
    <main className="storefront-state-page">
      <EmptyState
        title="403 — Access denied"
        description="Your account does not have permission to open this area. Choose the correct sign-in portal or return to the storefront."
        action={
          <div className="flex flex-wrap justify-center gap-12px">
            <Link href="/" className={`storefront-state-action ${focusClassName}`}>
              Back to home
            </Link>
            <Link href="/login" className={`storefront-state-action ${focusClassName}`}>
              Customer sign in
            </Link>
            <Link href="/admin/login" className={`storefront-state-action ${focusClassName}`}>
              Staff sign in
            </Link>
          </div>
        }
      />
    </main>
  );
}
