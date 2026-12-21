// أَعُوذُ بِاللَّهِ مِنَ الشَّيْطَانِ الرَّجِيمِ  (A'udhu billahi minash-shaytanir-rajim)
// بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ  (Bismillahir-Rahmanir-Rahim)

"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDocs,
  getAggregateFromServer,
  count,
  average,
  limit,
  startAfter,
  orderBy,
  query,
  serverTimestamp,
  updateDoc,
  where,
} from "firebase/firestore";
import { db } from "@/lib/firebase";

const FIRST = 5; // first page; "Show more" loads NEXT at a time
const NEXT = 10;

const shape = (d) => {
  const x = d.data();
  const created = x.createdAt?.toDate?.();
  return {
    id: d.id,
    userId: x.userId,
    name: x.name || "Anonymous",
    avatar: x.avatar || "",
    rating: Number(x.rating) || 0,
    text: x.text || "",
    date: created
      ? created.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })
      : "",
  };
};

// Paged reviews (5, then 10 at a time) instead of a live listener on every review.
// Count and average come from one cheap Firestore aggregate query, so they are right without loading every review.
// Same query as mobile (same Firestore index).
export default function useProductReviews(productId, uid) {
  const [reviews, setReviews] = useState([]);
  const [own, setOwn] = useState(null);
  const [stats, setStats] = useState({ average: 0, count: 0 });
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [done, setDone] = useState(false);
  const cursor = useRef(null);
  const busy = useRef(false);

  const load = useCallback(
    async (reset) => {
      if (!productId || busy.current) return;
      busy.current = true;
      if (!reset) setLoadingMore(true);
      try {
        const size = reset ? FIRST : NEXT;
        const snap = await getDocs(
          query(
            collection(db, "comments"),
            where("productId", "==", productId),
            orderBy("createdAt", "desc"),
            ...(!reset && cursor.current ? [startAfter(cursor.current)] : []),
            limit(size)
          )
        );
        cursor.current = snap.docs[snap.docs.length - 1] || cursor.current;
        setDone(snap.docs.length < size);
        const got = snap.docs.map(shape);
        setReviews((prev) =>
          reset ? got : [...prev, ...got.filter((g) => !prev.some((p) => p.id === g.id))]
        );
      } catch (err) {
        console.error("Reviews error:", err.code, err.message);
      } finally {
        busy.current = false;
        setLoading(false);
        setLoadingMore(false);
      }
    },
    [productId]
  );

  const loadStats = useCallback(async () => {
    if (!productId) return;
    try {
      const agg = await getAggregateFromServer(
        query(collection(db, "comments"), where("productId", "==", productId)),
        { count: count(), avg: average("rating") }
      );
      const d = agg.data();
      setStats({ count: d.count || 0, average: Math.round((Number(d.avg) || 0) * 10) / 10 });
    } catch (err) {
      console.error("Review totals error:", err.code, err.message);
    }
  }, [productId]);

  const loadOwn = useCallback(async () => {
    if (!productId || !uid) {
      setOwn(null);
      return;
    }
    try {
      const snap = await getDocs(
        query(collection(db, "comments"), where("productId", "==", productId), where("userId", "==", uid), limit(1))
      );
      setOwn(snap.empty ? null : shape(snap.docs[0]));
    } catch (err) {
      console.error("Own review error:", err.code, err.message);
    }
  }, [productId, uid]);

  useEffect(() => {
    setReviews([]);
    setDone(false);
    setLoading(true);
    cursor.current = null;
    busy.current = false;
    load(true);
    loadStats();
  }, [productId]);

  useEffect(() => {
    loadOwn();
  }, [loadOwn]);

  // call after posting / editing / deleting a review
  const refresh = useCallback(() => {
    cursor.current = null;
    busy.current = false;
    load(true);
    loadStats();
    loadOwn();
  }, [load, loadStats, loadOwn]);

  return {
    reviews,
    own,
    average: stats.average,
    count: stats.count,
    loading,
    loadingMore,
    done,
    loadMore: () => {
      if (!done) load(false);
    },
    refresh,
  };
}

// One review per buyer per product: posting again updates it (same as mobile)
export async function saveReview({ productId, user, rating, text }) {
  const existing = await getDocs(
    query(
      collection(db, "comments"),
      where("productId", "==", productId),
      where("userId", "==", user.uid)
    )
  );

  const fields = {
    text: text.trim(),
    rating,
    name: user.fullName || "Anonymous",
    avatar: user.avatar || null,
    createdAt: serverTimestamp(),
  };

  if (!existing.empty) {
    await updateDoc(doc(db, "comments", existing.docs[0].id), fields);
    return;
  }
  await addDoc(collection(db, "comments"), { productId, userId: user.uid, ...fields });
}

export function deleteReview(reviewId) {
  return deleteDoc(doc(db, "comments", reviewId));
}