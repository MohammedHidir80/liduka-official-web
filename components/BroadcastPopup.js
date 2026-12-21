// أَعُوذُ بِاللَّهِ مِنَ الشَّيْطَانِ الرَّجِيمِ  (A'udhu billahi minash-shaytanir-rajim)
// بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ  (Bismillahir-Rahmanir-Rahim)


"use client";

import { useEffect, useState } from "react";
import { collection, limit, onSnapshot, orderBy, query } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { useAuth } from "@/context/AuthContext";
import { BellIcon, XIcon } from "./icons";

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
  const [shown, setShown] = useState(false); // drives the fade-in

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

  // fade in when a notice appears, and let Esc close it
  useEffect(() => {
    if (!notice) { setShown(false); return; }
    const raf = requestAnimationFrame(() => setShown(true));
    const onKey = (e) => { if (e.key === "Escape") { setSeen(notice.id); setNotice(null); } };
    window.addEventListener("keydown", onKey);
    return () => { cancelAnimationFrame(raf); window.removeEventListener("keydown", onKey); };
  }, [notice]);

  if (!notice) return null;

  const close = () => {
    setSeen(notice.id);
    setNotice(null);
  };

  return (
    <div
      className={`fixed inset-0 z-[200] grid place-items-center bg-black/50 p-4 backdrop-blur-sm transition-opacity duration-200 ${shown ? "opacity-100" : "opacity-0"}`}
      role="dialog"
      aria-modal="true"
      aria-label={notice.title}
      onClick={close}
    >
      <div
        className={`relative flex max-h-[85dvh] w-full max-w-sm flex-col overflow-hidden rounded-3xl bg-white shadow-2xl transition duration-200 ${shown ? "translate-y-0 scale-100" : "translate-y-3 scale-95"}`}
        onClick={(e) => e.stopPropagation()}
      >
        {/* header band */}
        <div className="relative bg-gradient-to-br from-brand-600 to-brand-700 px-6 pb-6 pt-7 text-white">
          <button
            onClick={close}
            aria-label="Close"
            className="absolute right-3 top-3 grid h-8 w-8 place-items-center rounded-full bg-white/15 text-white transition hover:bg-white/25"
          >
            <XIcon size={16} />
          </button>
          <span className="grid h-12 w-12 place-items-center rounded-2xl bg-white/20">
            <BellIcon size={24} />
          </span>
          <p className="mt-4 text-[11px] font-bold uppercase tracking-widest text-white/75">Important notice</p>
          <h2 className="mt-1 break-words pr-6 text-xl font-extrabold leading-snug">{notice.title}</h2>
        </div>

        {/* long messages scroll inside the box, they never stretch the page */}
        <div className="min-h-0 flex-1 overflow-y-auto px-6 py-5">
          <p className="whitespace-pre-line break-words text-[15px] leading-relaxed text-ink-600">{notice.message}</p>
        </div>

        <div className="border-t border-ink-100 p-4">
          <button onClick={close} className="btn-primary w-full">
            Got it
          </button>
        </div>
      </div>
    </div>
  );
}