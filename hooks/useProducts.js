// أَعُوذُ بِاللَّهِ مِنَ الشَّيْطَانِ الرَّجِيمِ  (A'udhu billahi minash-shaytanir-rajim)
// بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ  (Bismillahir-Rahmanir-Rahim)

"use client";

import { useEffect, useMemo, useState } from "react";
import { collection, getDocs, onSnapshot, query, where } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { getExchangeRate } from "@/utils/currency";
import { toWebProduct, withDisplay } from "@/utils/product";

// Rating stored on the product document (kept up to date by updateProductRating). Both naming styles are accepted.
function storedRating(data) {
  const avg = data.averageRating ?? data.rating;
  const cnt = data.ratingsCount ?? data.ratingCount ?? data.reviewCount;
  const has = typeof avg === "number" && typeof cnt === "number";
  return { has, avg: has ? avg : 0, cnt: has ? cnt : 0 };
}

// Products with no stored rating (older ones): work it out from their reviews once per session, like mobile does.
const ratingMemo = new Map(); // productId -> { avg, cnt }
async function loadMissing(ids) {
  const need = ids.filter((id) => !ratingMemo.has(id));
  for (let i = 0; i < need.length; i += 30) {
    const part = need.slice(i, i + 30);
    try {
      const snap = await getDocs(query(collection(db, "comments"), where("productId", "in", part)));
      const sums = {};
      snap.forEach((d) => {
        const x = d.data();
        const r = Number(x.rating) || 0;
        if (!r) return;
        const t = (sums[x.productId] ||= { t: 0, n: 0 });
        t.t += r;
        t.n += 1;
      });
      part.forEach((id) => ratingMemo.set(id, sums[id] ? { avg: sums[id].t / sums[id].n, cnt: sums[id].n } : { avg: 0, cnt: 0 }));
    } catch (e) {
      console.error("Ratings error:", e?.code, e?.message);
    }
  }
}

export default function useProducts({ currency = "GHS", vendorId = null, category = null } = {}) {
  const [raw, setRaw] = useState([]);
  const [rates, setRates] = useState({});
  const [memoTick, setMemoTick] = useState(0); // re-render when reviews are worked out for older products
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // 1) Live active products that are in stock (same rule as mobile)
  useEffect(() => {
    setLoading(true);
    const constraints = [where("status", "==", "active")];
    if (vendorId) constraints.push(where("vendorId", "==", vendorId));
    if (category) constraints.push(where("category", "==", category));

    const q = query(collection(db, "products"), ...constraints);
    const unsub = onSnapshot(
      q,
      (snap) => {
        setRaw(snap.docs.map((d) => ({ ...toWebProduct(d), _rating: storedRating(d.data()) })).filter((p) => p.totalStock > 0));
        setLoading(false);
      },
      (err) => {
        console.error("Products snapshot error:", err.code, err.message);
        setError(err);
        setLoading(false);
      }
    );
    return () => unsub();
  }, [vendorId, category]);

  // 2) Exchange rates for every base currency in the list
  useEffect(() => {
    const bases = [...new Set(raw.map((p) => p.currency))].filter((b) => b !== currency);
    if (!bases.length) return;
    let cancelled = false;
    Promise.all(
      bases.map(async (b) => [`${b}_${currency}`, await getExchangeRate(b, currency)])
    ).then((pairs) => {
      if (!cancelled) setRates(Object.fromEntries(pairs));
    });
    return () => {
      cancelled = true;
    };
  }, [raw, currency]);

  // 2b) Older products without a stored rating
  useEffect(() => {
    const ids = raw.filter((p) => !p._rating?.has && !ratingMemo.has(p.id)).map((p) => p.id);
    if (!ids.length) return;
    let cancelled = false;
    loadMissing(ids).then(() => { if (!cancelled) setMemoTick((n) => n + 1); });
    return () => { cancelled = true; };
  }, [raw]);

  // 3) Final list. Ratings come from the product itself (kept up to date by the updateProductRating function),
  //    so the page no longer reads every review in the database.
  const products = useMemo(
    () =>
      raw.map((p) => {
        const rate = p.currency === currency ? 1 : rates[`${p.currency}_${currency}`];
        const r = p._rating?.has ? p._rating : ratingMemo.get(p.id) || { avg: 0, cnt: 0 };
        return withDisplay(p, { currency, rate, rating: r.avg, reviews: r.cnt });
      }),
    [raw, rates, currency, memoTick]
  );

  return { products, loading, error };
}