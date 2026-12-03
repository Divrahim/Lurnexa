"use client";

import { Dialog } from "radix-ui";
import { useEffect, useId, useRef, useState } from "react";
import Badge from "../ui/Badge";
import Card from "../ui/Card";
import ProductGrid from "../ui/ProductGrid";
import {
  filterProducts,
  getPriceBounds,
  getProductFilterOptions,
} from "./product-filters";

const desktopQuery = "(min-width: 64rem)";
const focus =
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring";
const secondaryButton = `min-h-48px rounded-md border border-primary bg-background px-12px text-14px font-semibold text-primary enabled:hover:bg-card disabled:border-border disabled:bg-muted disabled:text-foreground ${focus}`;

function FilterFields({
  options,
  enabled,
  selected,
  minimum,
  maximum,
  error,
  onBrandChange,
  onPriceChange,
  onClear,
  canClear,
}) {
  const priceErrorId = useId();

  if (!enabled && !canClear) {
    return (
      <p className="text-14px">Filters are available when products load.</p>
    );
  }

  return (
    <div className="grid gap-16px">
      {enabled && (
        <>
          <fieldset className="min-w-0">
            <legend className="font-semibold">Brand</legend>
            {options.brands.length ? (
              <div className="grid gap-4px">
                {options.brands.map((brand) => (
                  <label
                    key={brand}
                    className="flex min-h-32px cursor-pointer items-center gap-8px text-14px wrap-anywhere"
                  >
                    <input
                      type="checkbox"
                      className={`size-16px shrink-0 accent-primary ${focus}`}
                      checked={selected.includes(brand)}
                      onChange={(event) =>
                        onBrandChange(brand, event.target.checked)
                      }
                    />
                    <bdi>{brand}</bdi>
                  </label>
                ))}
              </div>
            ) : (
              <p className="text-14px">
                No brands are available for filtering.
              </p>
            )}
          </fieldset>
          <fieldset className="min-w-0" disabled={!options.currency}>
            <legend className="font-semibold">
              {options.currency ? `Price (${options.currency})` : "Price"}
            </legend>
            <div className="grid gap-8px">
              {[
                ["min", "Minimum price", minimum],
                ["max", "Maximum price", maximum],
              ].map(([name, label, entry]) => (
                <label key={name} className="grid min-w-0 gap-4px text-14px">
                  {label}
                  <input
                    type="text"
                    inputMode="decimal"
                    dir="ltr"
                    value={entry}
                    aria-invalid={error ? true : undefined}
                    aria-describedby={error ? priceErrorId : undefined}
                    className={`min-h-48px w-full min-w-0 rounded-md border border-muted-foreground bg-background px-8px text-16px disabled:border-border disabled:bg-muted aria-invalid:border-primary ${focus}`}
                    onChange={(event) =>
                      onPriceChange(name, event.target.value)
                    }
                  />
                </label>
              ))}
              {error && (
                <p
                  id={priceErrorId}
                  role="alert"
                  className="text-14px font-semibold"
                >
                  {error} Price filters are paused.
                </p>
              )}
              {!options.currency && (
                <p className="text-14px">
                  Price filtering requires prices in a single currency.
                </p>
              )}
            </div>
          </fieldset>
        </>
      )}
      <button
        type="button"
        disabled={!canClear}
        onClick={onClear}
        className={`justify-self-start ${secondaryButton}`}
      >
        Clear filters
      </button>
    </div>
  );
}

function FilterDrawer({ activeCount, desktopHeading, fields, resultSummary }) {
  const [open, setOpen] = useState(false);
  const [direction, setDirection] = useState("ltr");
  const trigger = useRef(null);

  useEffect(() => {
    if (!open) return;
    const desktop = window.matchMedia(desktopQuery);
    const closeOnDesktop = () => {
      if (desktop.matches) setOpen(false);
    };
    desktop.addEventListener("change", closeOnDesktop);
    return () => desktop.removeEventListener("change", closeOnDesktop);
  }, [open]);

  return (
    <div className="lg:hidden">
      <Dialog.Root
        open={open}
        onOpenChange={(nextOpen) => {
          if (nextOpen && trigger.current) {
            setDirection(getComputedStyle(trigger.current).direction);
          }
          setOpen(nextOpen);
        }}
      >
        <Dialog.Trigger
          ref={trigger}
          className={`inline-flex items-center gap-8px ${secondaryButton}`}
        >
          Filters
          {activeCount > 0 && <Badge size="sm">{activeCount} active</Badge>}
        </Dialog.Trigger>
        <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 z-50 bg-primary/50" />
          <Dialog.Content
            dir={direction}
            aria-describedby={undefined}
            onCloseAutoFocus={(event) => {
              if (window.matchMedia(desktopQuery).matches) {
                event.preventDefault();
                desktopHeading.current?.focus();
              }
            }}
            className="fixed inset-y-0 end-0 z-50 grid w-full max-w-[36rem] content-start gap-16px overflow-y-auto overscroll-contain border-s border-border bg-background p-16px shadow-lg"
          >
            <div className="flex flex-wrap items-center justify-between gap-8px">
              <Dialog.Title className="text-24px font-semibold text-primary">
                Filters
              </Dialog.Title>
              <Dialog.Close className={secondaryButton}>
                Close filters
              </Dialog.Close>
            </div>
            {resultSummary && (
              <p role="status" className="text-14px">
                {resultSummary}
              </p>
            )}
            <FilterFields {...fields} />
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </div>
  );
}

/**
 * Filters the complete normalized category listing supplied by the parent.
 * ProductGrid owns listing states and the parent owns retrieval and retry.
 */
export default function CategoryProducts({ status, products, onRetry }) {
  const [selected, setSelected] = useState([]);
  const [minimum, setMinimum] = useState("");
  const [maximum, setMaximum] = useState("");
  const desktopHeading = useRef(null);
  const enabled =
    status === "ready" && Array.isArray(products) && products.length > 0;
  const options = getProductFilterOptions(enabled ? products : []);
  const bounds = getPriceBounds(minimum, maximum, options.currency);
  const brands = selected.filter((brand) => options.brands.includes(brand));
  const filtered = enabled
    ? filterProducts(products, {
        brands,
        currency: options.currency,
        ...bounds,
      })
    : products;
  const activeCount =
    brands.length + Number(bounds.min !== null) + Number(bounds.max !== null);
  const resultSummary = enabled
    ? `${filtered.length} ${filtered.length === 1 ? "product" : "products"}`
    : null;
  const fields = {
    options,
    enabled,
    selected,
    minimum,
    maximum,
    error: bounds.error,
    onBrandChange: (brand, checked) =>
      setSelected((previous) =>
        checked
          ? [...previous, brand]
          : previous.filter((item) => item !== brand),
      ),
    onPriceChange: (name, entry) =>
      (name === "min" ? setMinimum : setMaximum)(entry),
    onClear: () => {
      setSelected([]);
      setMinimum("");
      setMaximum("");
    },
    canClear: selected.length > 0 || Boolean(minimum || maximum),
  };

  return (
    <div className="grid min-w-0 items-start gap-16px lg:grid-cols-[24rem_minmax(0,1fr)]">
      <FilterDrawer
        activeCount={activeCount}
        desktopHeading={desktopHeading}
        fields={fields}
        resultSummary={resultSummary}
      />
      <aside aria-label="Product filters" className="hidden min-w-0 lg:block">
        <Card variant="outline">
          <h2
            ref={desktopHeading}
            tabIndex={-1}
            className={`text-24px font-semibold text-primary ${focus}`}
          >
            Filters
          </h2>
          <FilterFields {...fields} />
        </Card>
      </aside>
      <div className="grid min-w-0 gap-8px">
        {enabled && <h2 className="sr-only">Products</h2>}
        {resultSummary && (
          <p role="status" className="text-14px">
            {resultSummary}
          </p>
        )}
        <ProductGrid
          products={filtered}
          status={status}
          onRetry={onRetry}
          columns={3}
        />
      </div>
    </div>
  );
}
