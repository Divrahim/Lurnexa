"use client";

import EmptyState from "@/components/ui/EmptyState";

/** @param {{ error: Error & { digest?: string }, retry: () => void }} props */
export default function Error({ retry }) {
  return (
    <main className="storefront-state-page">
      <EmptyState
        title={<span role="alert">Something went wrong</span>}
        description="We couldn’t load this page. Please try again."
        action={
          <button
            type="button"
            className="storefront-state-action"
            onClick={() => retry()}
          >
            Try again
          </button>
        }
      />
    </main>
  );
}
