import { Children, useId } from "react";
import Card from "@/components/ui/Card";
import Spinner from "@/components/ui/Spinner";

const messages = {
  empty: "No featured products are available right now.",
  error: "Featured products could not be loaded. Please try again later.",
  unavailable: "Featured products are currently unavailable.",
};

export default function FeaturedProducts({ status, children }) {
  const headingId = useId();

  return (
    <section aria-labelledby={headingId} className="grid min-w-0 gap-16px">
      <h2 id={headingId} className="text-30px font-semibold text-primary">
        Featured products
      </h2>
      {status === "ready" ? (
        <ul
          role="list"
          className="grid grid-cols-1 gap-16px md:grid-cols-2 lg:grid-cols-4"
        >
          {Children.map(children, (card) => (
            <li className="min-w-0">{card}</li>
          ))}
        </ul>
      ) : (
        <Card variant="outline">
          {status === "loading" ? (
            <p role="status" className="flex items-center gap-8px">
              <Spinner label="" size="sm" />
              Loading featured products…
            </p>
          ) : (
            <p>{messages[status]}</p>
          )}
        </Card>
      )}
    </section>
  );
}
