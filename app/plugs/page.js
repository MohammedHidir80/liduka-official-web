// أَعُوذُ بِاللَّهِ مِنَ الشَّيْطَانِ الرَّجِيمِ  (A'udhu billahi minash-shaytanir-rajim)
// بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ  (Bismillahir-Rahmanir-Rahim)

"use client";
// app/plugs/page.js — "My Plugs": the vendors this buyer has plugged into, as a simple list. Tap a vendor to open their catalog.

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo } from "react";
import { useSave } from "@/context/SaveContext";
import useVendors from "@/hooks/useVendors";
import VerifiedBadge from "@/components/VerifiedBadge";
import { ChevronLeftIcon, StoreIcon } from "@/components/icons";
import { normRegion, titleCase } from "@/utils/location";

export default function MyPlugsPage() {
  const router = useRouter();
  const { savedVendors, toggleSaveVendor } = useSave();
  const { vendors, loading } = useVendors();

  const mine = useMemo(
    () => vendors.filter((v) => savedVendors.includes(v.id)).sort((a, b) => a.name.localeCompare(b.name)),
    [vendors, savedVendors]
  );

  const unplug = (v) => {
    if (window.confirm(`Unplug from ${v.name}?`)) toggleSaveVendor(v.id);
  };

  return (
    <div className="container-page max-w-2xl py-4 md:py-6">
      <div className="mb-4 flex items-center gap-3">
        <button
          onClick={() => (window.history.length > 1 ? router.back() : router.push("/profile"))}
          className="grid h-9 w-9 place-items-center rounded-xl hover:bg-ink-100"
          aria-label="Back"
        >
          <ChevronLeftIcon size={20} />
        </button>
        <h1 className="text-xl font-extrabold text-ink-900">
          My Plugs{!loading && mine.length > 0 && <span className="ml-1.5 text-base font-bold text-ink-400">{mine.length}</span>}
        </h1>
      </div>

      {loading ? (
        <div className="overflow-hidden rounded-2xl bg-white shadow-card">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="flex items-center gap-3 border-b border-ink-50 p-4 last:border-0">
              <div className="h-12 w-12 animate-pulse rounded-full bg-ink-100" />
              <div className="h-4 w-40 animate-pulse rounded bg-ink-100" />
            </div>
          ))}
        </div>
      ) : mine.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-20 text-center">
          <StoreIcon size={32} className="mb-3 text-ink-300" />
          <p className="text-sm font-semibold text-ink-600">No plugs yet</p>
          <p className="mb-4 mt-1 text-xs text-ink-400">Plug into your favourite vendors and they will show up here.</p>
          <Link href="/vendors" className="btn-primary">
            Discover Vendors
          </Link>
        </div>
      ) : (
        <ul className="overflow-hidden rounded-2xl bg-white shadow-card">
          {mine.map((v) => {
            const place = [v.city, titleCase(normRegion(v.region))].filter(Boolean).join(", ");
            return (
              <li key={v.id} className="flex items-center gap-3 border-b border-ink-50 p-3 last:border-0 sm:p-4">
                <Link href={`/vendors/${v.id}`} className="flex min-w-0 flex-1 items-center gap-3">
                  {v.avatar ? (
                    <img src={v.avatar} alt={v.name} className="h-12 w-12 shrink-0 rounded-full object-cover" />
                  ) : (
                    <span className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-brand-50 text-base font-extrabold text-brand-600">
                      {v.name.charAt(0)}
                    </span>
                  )}
                  <div className="min-w-0">
                    <p className="flex items-center gap-1 text-sm font-bold text-ink-900">
                      <span className="truncate">{v.name}</span>
                      {v.verified && <VerifiedBadge size={14} className="shrink-0" />}
                    </p>
                    <p className="truncate text-xs text-ink-400">{place || "Location not available"}</p>
                  </div>
                </Link>
                <button
                  onClick={() => unplug(v)}
                  className="shrink-0 rounded-full border border-ink-200 px-4 py-1.5 text-xs font-bold text-ink-700 transition hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600"
                >
                  Unplug
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}