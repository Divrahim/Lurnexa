import Link from "next/link";
import EmptyState from "@/components/ui/EmptyState";

export default function NotFound() {
  return (
    <main className="storefront-state-page">
      <EmptyState
        title="404 — Page not found"
        description="The page you’re looking for may have moved or been removed."
        action={
          <Link href="/" className="storefront-state-action">
            Back to home
          </Link>
        }
      />
    </main>
  );
}
