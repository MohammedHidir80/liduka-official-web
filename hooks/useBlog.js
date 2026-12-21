// أَعُوذُ بِاللَّهِ مِنَ الشَّيْطَانِ الرَّجِيمِ  (A'udhu billahi minash-shaytanir-rajim)
// بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ  (Bismillahir-Rahmanir-Rahim)

"use client";
// hooks/useBlog.js — published posts from Firestore (collection "blog"). Posts dated in the future stay hidden until then.
// Only real, published posts are shown. (Set SHOW_DEMO to true to preview the demo articles again.)
import { useEffect, useState } from "react";
import { collection, getDocs, query, where } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { POSTS } from "@/data/blog";

const SHOW_DEMO = false;
let cache = null;

const byDate = (a, b) => String(b.date).localeCompare(String(a.date));

export function useBlogPosts() {
  const [posts, setPosts] = useState(cache);
  useEffect(() => {
    if (cache) return;
    getDocs(query(collection(db, "blog"), where("status", "==", "published")))
      .then((s) => {
        const now = new Date();
        const real = s.docs.map((d) => ({ id: d.id, ...d.data() })).filter((p) => p.date && new Date(p.date) <= now);
        cache = (real.length ? real : SHOW_DEMO ? POSTS : []).sort(byDate);
        setPosts(cache);
      })
      .catch(() => setPosts(SHOW_DEMO ? [...POSTS].sort(byDate) : []));
  }, []);
  return { posts: posts || [], loading: posts === null };
}