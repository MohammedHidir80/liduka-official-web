// أَعُوذُ بِاللَّهِ مِنَ الشَّيْطَانِ الرَّجِيمِ  (A'udhu billahi minash-shaytanir-rajim)
// بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ  (Bismillahir-Rahmanir-Rahim)


"use client";
// components/DetectedCountry.js (WEB) — shows the country found from the IP at signup. Read only, nobody picks it.
// onResult('checking' | 'ok' | 'unsupported' | 'error') lets the form block submit until it is 'ok'.
// Pass vendor on the vendor signup page: people outside GH, NG, KE and ZA can only sign up as buyers.
import { useCallback, useEffect, useState } from "react";
import { httpsCallable } from "firebase/functions";
import { functions } from "@/lib/firebase";

export default function DetectedCountry({ onResult, vendor = false }) {
  const [s, setS] = useState({ status: "checking" });

  const run = useCallback(async () => {
    setS({ status: "checking" }); onResult?.("checking");
    try {
      const r = (await httpsCallable(functions, "detectCountry")()).data;
      if (r?.supported && vendor && r.buyerOnly) { setS({ status: "unsupported", vendorBlocked: true }); onResult?.("unsupported"); }
      else if (r?.supported) { setS({ status: "ok", ...r }); onResult?.("ok"); }
      else { setS({ status: "unsupported" }); onResult?.("unsupported"); }
    } catch (e) {
      console.error("detectCountry failed:", e?.code, e?.message);
      setS({ status: "error", code: e?.code }); onResult?.("error");
    }
  }, [onResult, vendor]);
  useEffect(() => { run(); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  if (s.status === "checking") return <div className="rounded-xl border border-ink-100 p-3 text-sm text-ink-500">Checking your country…</div>;
  if (s.status === "ok") return (
    <div className="rounded-xl border border-brand-100 bg-brand-50 p-3">
      <p className="text-sm font-bold text-ink-900">{s.name} · prices in {s.currency}</p>
      <p className="text-xs text-ink-500">
        Detected automatically. It sets your currency and can't be changed later.
        {s.buyerOnly ? " Outside Ghana, Nigeria, Kenya and South Africa you can shop as a buyer." : ""}
      </p>
    </div>
  );
  return (
    <div className="flex items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">
      <span className="font-bold">
        {s.vendorBlocked
          ? "Vendor accounts are only available in Ghana, Nigeria, Kenya and South Africa."
          : s.status === "unsupported" ? "liduka isn't available in your country yet." : "We couldn't detect your country."}
      </span>
      {s.status === "error" && <button type="button" onClick={run} className="font-bold underline">Retry</button>}
    </div>
  );
}