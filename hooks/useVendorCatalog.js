// أَعُوذُ بِاللَّهِ مِنَ الشَّيْطَانِ الرَّجِيمِ  (A'udhu billahi minash-shaytanir-rajim)
// بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ  (Bismillahir-Rahmanir-Rahim)

"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { collection, getCountFromServer, getDocs, limit, query, startAfter, where } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { getExchangeRate } from "@/utils/currency";
import { toWebProduct, withDisplay } from "@/utils/product";

const PAGE = 12;

// One vendor's active products, 12 at a time (one-time reads, no live listener), shown in the buyer's currency.
// Same product shape as useProducts, so ProductCard works unchanged.
export default function useVendorCatalog({ vendorId, currency = "GHS" }) {
  const [raw, setRaw] = useState([]);
  const [rates, setRates] = useState({});
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [done, setDone] = useState(false);
  const [total, setTotal] = useState(null);
  const cursor = useRef(null);
  const busy = useRef(false);

  const load = useCallback(
    async (reset) => {
      if (!vendorId || busy.current) return;
      busy.current = true;
      if (!reset) setLoadingMore(true);
      try {
        const snap = await getDocs(
          query(
            collection(db, "products"),
            where("status", "==", "active"),
            where("vendorId", "==", vendorId),
            ...(!reset && cursor.current ? [startAfter(cursor.current)] : []),
            limit(PAGE)
          )
        );
        cursor.current = snap.docs[snap.docs.length - 1] || cursor.current;
        setDone(snap.docs.length < PAGE);
        const got = snap.docs.map(toWebProduct).filter((p) => p.totalStock > 0);
        setRaw((prev) => {
          const base = reset ? [] : prev;
          const seen = new Set(base.map((p) => p.id));
          return [...base, ...got.filter((p) => !seen.has(p.id))];
        });
      } catch (err) {
        console.error("Vendor products error:", err.code, err.message);
      } finally {
        busy.current = false;
        setLoading(false);
        setLoadingMore(false);
      }
    },
    [vendorId]
  );

  useEffect(() => {
    setRaw([]);
    setDone(false);
    setTotal(null);
    setLoading(true);
    cursor.current = null;
    busy.current = false;
    if (!vendorId) {
      setLoading(false);
      return;
    }
    load(true);
    getCountFromServer(
      query(collection(db, "products"), where("status", "==", "active"), where("vendorId", "==", vendorId))
    )
      .then((s) => setTotal(s.data().count))
      .catch(() => {});
  }, [vendorId]);

  // exchange rates for every base currency in the list
  useEffect(() => {
    const bases = [...new Set(raw.map((p) => p.currency))].filter((b) => b !== currency);
    if (!bases.length) return;
    let cancelled = false;
    Promise.all(bases.map(async (b) => [`${b}_${currency}`, await getExchangeRate(b, currency)])).then((pairs) => {
      if (!cancelled) setRates(Object.fromEntries(pairs));
    });
    return () => {
      cancelled = true;
    };
  }, [raw, currency]);

  const products = useMemo(
    () =>
      raw.map((p) => {
        const rate = p.currency === currency ? 1 : rates[`${p.currency}_${currency}`];
        return withDisplay(p, {
          currency,
          rate,
          rating: Number(p.averageRating) || 0,
          reviews: Number(p.ratingsCount) || 0,
        });
      }),
    [raw, rates, currency]
  );

  return { products, loading, loadingMore, done, total, loadMore: () => { if (!done) load(false); } };
}