"use client";

import { useEffect, useState } from "react";
import { collection, limit, onSnapshot, orderBy, query } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { useAuth } from "@/context/AuthContext";

const KEY = "liduka_broadcast_seen";
const MAX_AGE = 7 * 24 * 60 * 60 * 1000; // older notices are not shown

const getSeen = () => {
  try { return localStorage.getItem(KEY) || ""; } catch { return ""; }
};
const setSeen = (id) => {
  try { localStorage.setItem(KEY, id); } catch { /* storage blocked */ }
};

// Does this broadcast's audience include me?
function forMe(target, user) {
  const t = String(target || "all_users").toLowerCase();
  const vendor = user?.role === "vendor";
  if (t.includes("vendor")) return vendor;
  if (t.includes("buyer") || t.includes("customer")) return !vendor;
  return true;
}

// Admin broadcasts pop up on the screen so nobody misses them. Mount once, inside the auth provider.
export default function BroadcastPopup() {
  const { user } = useAuth();
  const uid = user?.uid;
  const [notice, setNotice] = useState(null);

  useEffect(() => {
    if (!uid) {
      setNotice(null);
      return;
    }
    // newest 5 only; after that, one read per new broadcast
    const q = query(collection(db, "broadcastNotifications"), orderBy("createdAt", "desc"), limit(5));
    const unsub = onSnapshot(
      q,
      (snap) => {
        const seen = getSeen();
        const now = Date.now();
        const pick = snap.docs.find((d) => {
          const x = d.data();
          const at = x.createdAt?.toMillis?.() || 0;
          return at && now - at < MAX_AGE && forMe(x.target, user);
        });
        // show the newest notice for me, unless I already closed it
        if (pick && pick.id !== seen) setNotice({ id: pick.id, title: pick.data().title, message: pick.data().message });
      },
      () => {} // no access or offline: just no pop-up
    );
    return () => unsub();
  }, [uid, user?.role]);

  if (!notice) return null;

  const close = () => {
    setSeen(notice.id);
    setNotice(null);
  };

  return (
    <div
      className="fixed inset-0 z-[200] grid place-items-center bg-black/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-label={notice.title}
      onClick={close}
    >
      <div className="relative w-full max-w-sm rounded-2xl bg-white p-6 shadow-2xl" onClick={(e) => e.stopPropagation()}>
        <button
          onClick={close}
          aria-label="Close"
          className="absolute right-3 top-3 grid h-8 w-8 place-items-center rounded-full text-lg text-ink-500 hover:bg-ink-100"
        >
          ✕
        </button>
        <p className="mb-2 text-[11px] font-bold uppercase tracking-wide text-brand-600">Important notice</p>
        <h2 className="pr-8 text-lg font-extrabold text-ink-900">{notice.title}</h2>
        <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-ink-600">{notice.message}</p>
        <button onClick={close} className="btn-primary mt-5 w-full">
          Got it
        </button>
      </div>
    </div>
  );
}