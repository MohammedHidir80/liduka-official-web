// أَعُوذُ بِاللَّهِ مِنَ الشَّيْطَانِ الرَّجِيمِ  (A'udhu billahi minash-shaytanir-rajim)
// بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ  (Bismillahir-Rahmanir-Rahim)

"use client";

import { useMemo } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/context/AuthContext";
import useProducts from "@/hooks/useProducts";
import useQuickAdd from "@/hooks/useQuickAdd";
import ProductCard from "@/components/ProductCard";
import VariantModal from "@/components/VariantModal";
import VerifiedBadge from "@/components/VerifiedBadge";
import TrackImpression from "@/components/TrackImpression";

const MAX = 8;

// "More from {vendor}": other active products from the vendor who owns the product being viewed.
export default function MoreFromVendor({ vendor, productId, verified }) {
  const router = useRouter();
  const { user } = useAuth();
  const { products, loading } = useProducts({
    currency: user?.currency || "GHS",
    vendorId: vendor?.id || null,
  });
  const { quickAdd, modalProps } = useQuickAdd();

  const others = useMemo(
    () => products.filter((p) => p.id !== productId).slice(0, MAX),
    [products, productId]
  );

  if (!vendor?.id) return null;
  if (!loading && others.length === 0) return null;

  const open = () => router.push(`/vendors/${vendor.id}`);

  return (
    <section className="mt-12">
      <div className="mb-4 flex items-center justify-between gap-3">
        <button onClick={open} className="flex min-w-0 items-center gap-3 text-left">
          <span className="h-10 w-10 shrink-0 overflow-hidden rounded-full bg-brand-50">
            {vendor.avatar ? (
              <img src={vendor.avatar} alt={vendor.name} className="h-full w-full object-cover" />
            ) : (
              <span className="grid h-full w-full place-items-center font-extrabold text-brand-600">
                {(vendor.name || "?").charAt(0)}
              </span>
            )}
          </span>
          <span className="min-w-0">
            <span className="block text-[11px] font-semibold uppercase text-ink-400">More from</span>
            <span className="flex items-center gap-1.5">
              <span className="truncate text-base font-extrabold text-ink-900">{vendor.name}</span>
              {verified && <VerifiedBadge size={16} className="shrink-0" />}
            </span>
          </span>
        </button>
        <button onClick={open} className="shrink-0 text-sm font-bold text-brand-600 hover:underline">
          Visit store
        </button>
      </div>

      {loading ? (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="h-56 animate-pulse rounded-2xl bg-ink-100" />
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
          {others.map((p) => (
            <TrackImpression key={p.id} id={p.id}>
              <ProductCard product={p} vendor={vendor} onAddToCart={quickAdd} />
            </TrackImpression>
          ))}
        </div>
      )}

      <VariantModal {...modalProps} />
    </section>
  );
}