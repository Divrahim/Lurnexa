export default function Loading() {
  return (
    <main className="storefront-state-page">
      <div className="storefront-state" role="status">
        <span
          aria-hidden="true"
          className="size-[3.2rem] rounded-full border-2 border-primary border-t-transparent motion-safe:animate-spin"
        />
        <p className="text-[1.6rem] font-semibold text-primary">
          Loading the storefront…
        </p>
      </div>
    </main>
  );
}
