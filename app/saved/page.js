// أَعُوذُ بِاللَّهِ مِنَ الشَّيْطَانِ الرَّجِيمِ  (A'udhu billahi minash-shaytanir-rajim)
// بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ  (Bismillahir-Rahmanir-Rahim)


"use client";

import { useMemo } from "react";
import Link from "next/link";
import { useAuth } from "@/context/AuthContext";
import { useSave } from "@/context/SaveContext";
import useProducts from "@/hooks/useProducts";
import useVendors from "@/hooks/useVendors";
import useQuickAdd from "@/hooks/useQuickAdd";
import ProductCard from "@/components/ProductCard";
import VariantModal from "@/components/VariantModal";
import { HeartIcon } from "@/components/icons";

export default function SavedPage() {
  const { user } = useAuth();
  const { savedProducts, unsaveProduct } = useSave();
  const { products, loading } = useProducts({ currency: user?.currency || "GHS" });
  const { vendorById } = useVendors();
  const { quickAdd, modalProps } = useQuickAdd();

  const mySavedProducts = useMemo(
    () => products.filter((p) => savedProducts.includes(p.id)),
    [products, savedProducts]
  );

  // Saved products that were deleted, deactivated or sold out
  const unavailableIds = useMemo(
    () =>
      loading ? [] : savedProducts.filter((id) => !products.some((p) => p.id === id)),
    [loading, savedProducts, products]
  );

  return (
    <div className="container-page py-6">
      <h1 className="mb-4 text-xl font-extrabold tracking-tight">Saved</h1>

      {unavailableIds.length > 0 && (
        <div className="mb-4 flex items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
          <span>
            {unavailableIds.length} saved{" "}
            {unavailableIds.length === 1 ? "item is" : "items are"} no longer available.
          </span>
          <button
            onClick={() => unavailableIds.forEach(unsaveProduct)}
            className="shrink-0 font-bold underline"
          >
            Remove
          </button>
        </div>
      )}

      {loading ? (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="h-56 animate-pulse rounded-2xl bg-ink-100" />
          ))}
        </div>
      ) : mySavedProducts.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-20 text-center">
          <HeartIcon size={32} className="mb-3 text-ink-300" />
          <p className="text-sm font-semibold text-ink-600">No saved products</p>
          <p className="mb-4 mt-1 text-xs text-ink-400">
            Tap the heart icon on any product to save it here.
          </p>
          <Link href="/" className="btn-primary">
            Browse Products
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
          {mySavedProducts.map((p) => (
            <ProductCard
              key={p.id}
              product={p}
              vendor={vendorById[p.vendorId]}
              onAddToCart={quickAdd}
            />
          ))}
        </div>
      )}

      <VariantModal {...modalProps} />
    </div>
  );
}