"use client";
// hooks/useWebReels.js — products that have a video, 10 products per read, newest first (same rule as the mobile app).
// Your own country comes first. Each new batch is APPENDED, so what you are watching never jumps.
import { useCallback, useEffect, useRef, useState } from "react";
import { collection, getDocs, limit, orderBy, query, startAfter, where } from "firebase/firestore";
import { db } from "@/lib/firebase";

const PAGE = 10;
const TTL = 5 * 60 * 1000;
let cache = null; // { at, items, cursor, done }

const stockOf = (d) =>
  Array.isArray(d.variants) && d.variants.length
    ? d.variants.reduce((s, v) => s + (Number(v.stock) || 0), 0)
    : Number(d.totalStock ?? d.stock) || 0;

const toReel = (snap) => {
  const d = snap.data();
  return {
    id: snap.id,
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

export default function useWebReels(countryCode) {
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
      if (countryCode) got.sort((a, b) => (b.countryCode === countryCode) - (a.countryCode === countryCode)); // stable: own country first
      cursor.current = last;
      const base = reset ? [] : itemsRef.current;
      const have = new Set(base.map((p) => p.id));
      const next = [...base, ...got.filter((p) => !have.has(p.id))];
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
  }, [countryCode]);

  useEffect(() => { if (!fresh) fetchPage(true); }, []); // eslint-disable-line

  return {
    items, loading, loadingMore, done, error,
    loadMore: () => { if (!done && !busy.current) fetchPage(false); },
    retry: () => { cache = null; fetchPage(true); },
  };
}