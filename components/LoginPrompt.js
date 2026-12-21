// أَعُوذُ بِاللَّهِ مِنَ الشَّيْطَانِ الرَّجِيمِ  (A'udhu billahi minash-shaytanir-rajim)
// بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ  (Bismillahir-Rahmanir-Rahim)


"use client";
// components/LoginPrompt.js
// Guests can browse products and vendor stores. When they try to do something that needs an account
// (add to cart, buy, save, follow) call askLogin("add items to your cart") from anywhere: this box opens,
// and after they log in they come straight back to the page they were on.
import { useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";

const EVENT = "liduka:login-required";
export const AFTER_LOGIN_KEY = "@liduka_after_login";

export function askLogin(action = "continue") {
  if (typeof window !== "undefined") window.dispatchEvent(new CustomEvent(EVENT, { detail: action }));
}

export default function LoginPrompt() {
  const router = useRouter();
  const pathname = usePathname();
  const [action, setAction] = useState("");

  useEffect(() => {
    const on = (e) => setAction(String(e.detail || "continue"));
    window.addEventListener(EVENT, on);
    return () => window.removeEventListener(EVENT, on);
  }, []);
  useEffect(() => { setAction(""); }, [pathname]);

  if (!action) return null;

  const go = () => {
    try { sessionStorage.setItem(AFTER_LOGIN_KEY, window.location.pathname + window.location.search); } catch {}
    setAction("");
    router.push("/login");
  };

  return (
    <div className="fixed inset-0 z-[120] flex items-end justify-center bg-black/60 backdrop-blur-sm sm:items-center sm:p-4" onClick={() => setAction("")}>
      <div className="w-full max-w-sm rounded-t-3xl bg-white p-6 text-center shadow-xl sm:rounded-3xl" onClick={(e) => e.stopPropagation()}>
        <h3 className="text-lg font-extrabold text-ink-900">Log in to continue</h3>
        <p className="mt-2 text-sm text-ink-500">Log in or create an account to {action}.</p>
        <button type="button" onClick={go} className="btn-primary mt-5 w-full py-3">Log in or sign up</button>
        <button type="button" onClick={() => setAction("")} className="mt-2 w-full py-2 text-sm font-bold text-ink-500 hover:text-ink-900">Keep browsing</button>
      </div>
    </div>
  );
}