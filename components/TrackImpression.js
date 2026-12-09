"use client";

import { useEffect, useRef } from "react";
import { useAuth } from "@/context/AuthContext";
import { trackImpression } from "@/lib/productStats";

// Wrap a product card: it counts as an impression when at least half of it was on screen for 1 second.
export default function TrackImpression({ id, children }) {
  const ref = useRef(null);
  const { user } = useAuth();
  const uid = user?.uid;

  useEffect(() => {
    const el = ref.current;
    if (!el || !uid || !id || typeof IntersectionObserver === "undefined") return;
    let timer;
    const io = new IntersectionObserver(
      ([entry]) => {
        clearTimeout(timer);
        if (entry.isIntersecting) {
          timer = setTimeout(() => { trackImpression(uid, id); io.disconnect(); }, 1000);
        }
      },
      { threshold: 0.5 }
    );
    io.observe(el);
    return () => { clearTimeout(timer); io.disconnect(); };
  }, [id, uid]);

  return <div ref={ref} className="h-full">{children}</div>;
}