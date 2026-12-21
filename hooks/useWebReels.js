// أَعُوذُ بِاللَّهِ مِنَ الشَّيْطَانِ الرَّجِيمِ  (A'udhu billahi minash-shaytanir-rajim)
// بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ  (Bismillahir-Rahmanir-Rahim)


"use client";
// hooks/useWebReels.js — products that have a video, 10 products per read, newest first (same rule as the mobile app).
// Your own country comes first. Each new batch is APPENDED, so what you are watching never jumps.
import { useCallback, useEffect, useRef, useState } from "react";
import { collection, getDocs, limit, orderBy, query, startAfter, where } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { buildLocationFeed, newSeed } from "@/hooks/useLocationFeed";

const PAGE = 10;
const TTL = 5 * 60 * 1000;
let cache = null; // { at, items, cursor, done }
const SEED = newSeed(); // one mix per visit, so the order stays steady while you watch

const stockOf = (d) =>
  Array.isArray(d.variants) && d.variants.length
    ? d.variants.reduce((s, v) => s + (Number(v.stock) || 0), 0)
    : Number(d.totalStock ?? d.stock) || 0;

const toReel = (snap) => {
  const d = snap.data();
  return {
    ...d, // keep every field, so the cart gets the same product data as from the product page
    id: snap.id,
    status: d.status || "active",
    title: d.name || d.title || "",
    variants: Array.isArray(d.variants) ? d.variants : [],
    totalStock: stockOf(d),
    name: d.name || d.title || "",
    video: d.video || "",
    images: Array.isArray(d.images) ? d.images : [],
    price: Number(d.price) || 0,
    currency: d.currency || "GHS",
    vendorId: d.vendorId || "",
    vendorName: d.vendorName || "",
    countryCode: d.countryCode || "",
    stock: stockOf(d),
  };
};

export default function useWebReels({ countryCode, city, region } = {}) {
  const fresh = cache && Date.now() - cache.at < TTL;
  const [items, setItems] = useState(fresh ? cache.items : []);
  const [loading, setLoading] = useState(!fresh);
  const [loadingMore, setLoadingMore] = useState(false);
  const [done, setDone] = useState(fresh ? cache.done : false);
  const [error, setError] = useState(false);
  const cursor = useRef(fresh ? cache.cursor : null);
  const busy = useRef(false);
  const itemsRef = useRef(items);
  itemsRef.current = items;

  const fetchPage = useCallback(async (reset) => {
    if (busy.current) return;
    busy.current = true;
    setError(false);
    if (!reset && itemsRef.current.length) setLoadingMore(true);
    try {
      let last = reset ? null : cursor.current;
      let got = [];
      let isDone = false;
      // many products have no video: look through up to 4 pages to find some
      for (let i = 0; i < 4 && got.length < 5 && !isDone; i++) {
        const snap = await getDocs(query(
          collection(db, "products"),
          where("status", "==", "active"),
          orderBy("createdAt", "desc"),
          ...(last ? [startAfter(last)] : []),
          limit(PAGE)
        ));
        if (snap.docs.length < PAGE) isDone = true;
        last = snap.docs[snap.docs.length - 1] || last;
        got = got.concat(snap.docs.map(toReel).filter((p) => p.video && p.stock > 0));
      }
      cursor.current = last;
      const base = reset ? [] : itemsRef.current;
      const have = new Set(base.map((p) => p.id));
      // Same ranking as the home page (nearby first, some fresh and random picks), applied to each new batch.
      // Your own country goes first, then the rest. Batches are only ever appended, so nothing jumps.
      const fresh = got.filter((p) => !have.has(p.id));
      const mine = countryCode ? fresh.filter((p) => p.countryCode === countryCode) : fresh;
      const others = countryCode ? fresh.filter((p) => p.countryCode !== countryCode) : [];
      const opts = { city, region, seed: SEED };
      const next = [...base, ...buildLocationFeed(mine, opts), ...buildLocationFeed(others, opts)];
      setItems(next);
      setDone(isDone);
      cache = { at: Date.now(), items: next, cursor: last, done: isDone };
    } catch (e) {
      console.error("Reels load error:", e?.code, e?.message);
      setError(true);
    } finally {
      busy.current = false;
      setLoading(false);
      setLoadingMore(false);
    }
  }, [countryCode, city, region]);

  useEffect(() => { if (!fresh) fetchPage(true); }, []); // eslint-disable-line

  return {
    items, loading, loadingMore, done, error,
    loadMore: () => { if (!done && !busy.current) fetchPage(false); },
    retry: () => { cache = null; fetchPage(true); },
  };
}