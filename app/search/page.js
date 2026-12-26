// أَعُوذُ بِاللَّهِ مِنَ الشَّيْطَانِ الرَّجِيمِ  (A'udhu billahi minash-shaytanir-rajim)
// بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ  (Bismillahir-Rahmanir-Rahim)

"use client";

import { Suspense, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useAuth } from "@/context/AuthContext";
import { useSettings } from "@/context/SettingsContext";
import useProducts from "@/hooks/useProducts";
import useVendors from "@/hooks/useVendors";
import useQuickAdd from "@/hooks/useQuickAdd";
import ProductCard from "@/components/ProductCard";
import TrackImpression from "@/components/TrackImpression";
import VariantModal from "@/components/VariantModal";
import { normRegion, titleCase } from "@/utils/location";
import { SearchIcon, ChevronLeftIcon } from "@/components/icons";

function SearchResultsContent() {
  const router = useRouter();
  const params = useSearchParams();
  const { user } = useAuth();
  const { t } = useSettings();

  const query = (params.get("q") || "").trim();
  const [input, setInput] = useState(query);
  useEffect(() => setInput(query), [query]);

  const { products, loading } = useProducts({ currency: user?.currency || "GHS" });
  const { vendors, vendorById, loading: vendorsLoading } = useVendors();
  const { quickAdd, modalProps } = useQuickAdd();

  const q = query.toLowerCase();

  // Filters: what to show, and a price range (items only)
  const [show, setShow] = useState("all"); // all | items | vendors
  const [minP, setMinP] = useState("");
  const [maxP, setMaxP] = useState("");
  const cur = user?.currency || "GHS";
  const amount = (p) => Number(p.displayAmount ?? p.price) || 0;
  const lo = minP === "" ? null : Number(minP);
  const hi = maxP === "" ? null : Number(maxP);
  const priceOn = lo !== null || hi !== null;

  const textMatched = useMemo(() => {
    if (!q) return [];
    const rank = (p) => {
      const n = (p.name || "").toLowerCase();
      return n.startsWith(q) ? 0 : n.includes(q) ? 1 : 2;
    };
    return products
      .filter((p) =>
        [p.name, p.category, p.subcategory, ...(Array.isArray(p.subcategories) ? p.subcategories : [])]
          .filter(Boolean)
          .some((f) => String(f).toLowerCase().includes(q))
      )
      .sort((a, b) => rank(a) - rank(b));
  }, [products, q]);

  const matchedProducts = useMemo(
    () =>
      textMatched.filter((p) => {
        const a = amount(p);
        return (lo === null || a >= lo) && (hi === null || a <= hi);
      }),
    [textMatched, lo, hi]
  );

  const matchedVendors = useMemo(
    () => (q ? vendors.filter((v) => v.name.toLowerCase().includes(q)) : []),
    [vendors, q]
  );

  const handleSubmit = (e) => {
    e.preventDefault();
    if (input.trim()) router.push(`/search?q=${encodeURIComponent(input.trim())}`);
  };

  const busy = loading || vendorsLoading;
  const showVendors = show !== "items";
  const showItems = show !== "vendors";
  const hasResults = (showVendors && matchedVendors.length > 0) || (showItems && matchedProducts.length > 0);

  return (
    <div className="container-page max-w-5xl py-4 md:py-6">
      <div className="mb-6 flex items-center gap-2">
        <button
          onClick={() => router.back()}
          className="grid h-9 w-9 shrink-0 place-items-center rounded-xl hover:bg-ink-100"
          aria-label="Back"
        >
          <ChevronLeftIcon size={20} />
        </button>
        <form onSubmit={handleSubmit} className="flex-1">
          <label className="relative block">
            <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-400">
              <SearchIcon size={18} />
            </span>
            <input
              autoFocus
              value={input}
              onChange={(e) => setInput(e.target.value)}
              className="input pl-10 shadow-sm"
              placeholder={t.search}
            />
          </label>
        </form>
      </div>

      {query && (
        <div className="mb-5 space-y-3">
          <div className="flex gap-2">
            {[
              ["all", "All"],
              ["items", `Items (${textMatched.length})`],
              ["vendors", `Vendors (${matchedVendors.length})`],
            ].map(([k, label]) => (
              <button
                key={k}
                type="button"
                onClick={() => setShow(k)}
                className={`rounded-full px-4 py-1.5 text-sm font-bold transition ${
                  show === k ? "bg-brand-600 text-white" : "bg-ink-100 text-ink-600"
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {showItems && (
            <div className="flex flex-wrap items-center gap-2 text-sm">
              <span className="font-semibold text-ink-500">Price ({cur})</span>
              <input
                type="number"
                inputMode="decimal"
                min="0"
                value={minP}
                onChange={(e) => setMinP(e.target.value)}
                placeholder="Min"
                className="input h-9 w-24 px-3"
              />
              <span className="text-ink-400">to</span>
              <input
                type="number"
                inputMode="decimal"
                min="0"
                value={maxP}
                onChange={(e) => setMaxP(e.target.value)}
                placeholder="Max"
                className="input h-9 w-24 px-3"
              />
              {priceOn && (
                <button type="button" onClick={() => { setMinP(""); setMaxP(""); }} className="font-bold text-brand-600">
                  Clear
                </button>
              )}
            </div>
          )}
        </div>
      )}

      {!query ? (
        <p className="py-20 text-center text-sm text-ink-500">Type something to start searching...</p>
      ) : busy ? (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="h-56 animate-pulse rounded-2xl bg-ink-100" />
          ))}
        </div>
      ) : !hasResults ? (
        <div className="flex flex-col items-center justify-center py-20 text-center">
          <div className="mb-4 grid h-20 w-20 place-items-center rounded-full bg-ink-50 text-ink-300">
            <SearchIcon size={32} />
          </div>
          <h2 className="mb-1 text-lg font-bold text-ink-900">
            {t.noResults} "{query}"
          </h2>
          <p className="mb-6 text-sm text-ink-500">
            {priceOn ? "Try widening your price range." : "Try checking your spelling or using more general terms."}
          </p>
          <button onClick={() => router.push("/")} className="btn-primary">
            Back to Home
          </button>
        </div>
      ) : (
        <div className="space-y-8">
          {showVendors && matchedVendors.length > 0 && (
            <section>
              <h2 className="mb-3 text-base font-extrabold tracking-tight text-ink-900">
                Vendors ({matchedVendors.length})
              </h2>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {matchedVendors.map((v) => {
                  const place = [v.city, titleCase(normRegion(v.region))].filter(Boolean).join(", ");
                  return (
                    <Link
                      key={v.id}
                      href={`/vendors/${v.id}`}
                      className="card flex items-center gap-3 border border-transparent p-3 transition hover:border-brand-200"
                    >
                      {v.avatar ? (
                        <img src={v.avatar} alt={v.name} className="h-12 w-12 shrink-0 rounded-full object-cover" />
                      ) : (
                        <span className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-brand-50 text-base font-extrabold text-brand-600">
                          {v.name.charAt(0)}
                        </span>
                      )}
                      <div className="min-w-0 flex-1">
                        <h3 className="truncate text-sm font-bold text-ink-900">{v.name}</h3>
                        <p className="truncate text-xs text-ink-500">{place || "Location not available"}</p>
                      </div>
                    </Link>
                  );
                })}
              </div>
            </section>
          )}

          {showItems && matchedProducts.length > 0 && (
            <section>
              <h2 className="mb-3 text-base font-extrabold tracking-tight text-ink-900">
                Items ({matchedProducts.length})
              </h2>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
                {matchedProducts.map((p) => (
                  <TrackImpression key={p.id} id={p.id}>
                    <ProductCard product={p} vendor={vendorById[p.vendorId]} onAddToCart={quickAdd} />
                  </TrackImpression>
                ))}
              </div>
            </section>
          )}
        </div>
      )}

      <VariantModal {...modalProps} />
    </div>
  );
}

export default function SearchPage() {
  return (
    <Suspense fallback={<div className="grid min-h-dvh place-items-center">Loading...</div>}>
      <SearchResultsContent />
    </Suspense>
  );
}