// أَعُوذُ بِاللَّهِ مِنَ الشَّيْطَانِ الرَّجِيمِ  (A'udhu billahi minash-shaytanir-rajim)
// بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ  (Bismillahir-Rahmanir-Rahim)

"use client";
// hooks/useDeliveryQuote.js
// Asks the server how THIS order is delivered: "platform" (Liduka delivery, with a fee) only when the buyer's place and every
// vendor's place are switched on in the admin Delivery zones; otherwise "vendor" (no fee, the vendor arranges it).
// The server uses the same rule when the order is placed, so what you see here is what is charged.
import { useEffect, useState } from "react";
import { httpsCallable } from "firebase/functions";
import { functions } from "@/lib/firebase";

const EMPTY = {
  loading: false,
  mode: "vendor",
  fee: 0,
  available: true,
  partnerByVendor: {},
  shipmentPartner: null, // kept for compatibility: partners are no longer auto-assigned
};

export default function useDeliveryQuote(address, lines) {
  const [state, setState] = useState({ ...EMPTY, loading: true });
  const region = address?.region || "";
  const city = address?.city || "";
  const send = (lines || []).map((l) => ({ productId: l.productId || l.id, quantity: l.quantity || l.qty || 1 })).filter((l) => l.productId);
  const idsKey = send.map((l) => `${l.productId}x${l.quantity}`).join(",");

  useEffect(() => {
    if (!region || !city || send.length === 0) {
      setState(EMPTY);
      return;
    }
    let alive = true;
    setState((s) => ({ ...s, loading: true }));
    httpsCallable(functions, "getDeliveryQuote")({ address: { region, city }, lines: send })
      .then((res) => {
        if (!alive) return;
        const d = res.data || {};
        setState({ ...EMPTY, mode: d.mode === "platform" ? "platform" : "vendor", fee: Number(d.fee) || 0 });
      })
      .catch(() => { if (alive) setState(EMPTY); }); // on any error the order is treated as vendor-arranged
    return () => { alive = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [region, city, idsKey]);

  return state;
}