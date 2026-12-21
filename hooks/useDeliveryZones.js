// أَعُوذُ بِاللَّهِ مِنَ الشَّيْطَانِ الرَّجِيمِ  (A'udhu billahi minash-shaytanir-rajim)
// بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ  (Bismillahir-Rahmanir-Rahim)

"use client";

import { useEffect, useState } from "react";
import { doc, getDoc } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { GHANA_REGIONS } from "@/data/ghana";

// One document: settings/deliveryZones. Cached in memory + sessionStorage for 10 minutes,
// so checkout costs at most one read per 10 minutes.
// The admin panel now saves the NEW format { countries: { GH: { regions } } } (and discoverLocations adds new places to it),
// so this reads it. The fixed list in data/ghana is only a last resort when the document is missing or can't be read.
const KEY = "Liduka.deliveryZones.v2";
const TTL = 10 * 60 * 1000;
let mem = null; // { at, data }
let inflight = null;

export const zoneKey = (s) =>
  String(s || "").toLowerCase().replace(/\s*region\s*$/, "").trim().replace(/[\s_-]+/g, "_");

const NAMES = { ghana: "GH", nigeria: "NG", kenya: "KE", "south africa": "ZA", togo: "TG", rwanda: "RW", benin: "BJ", senegal: "SN", tanzania: "TZ", uganda: "UG" };
const toCode = (c) => {
  const s = String(c || "").trim();
  if (!s) return "GH";
  return s.length === 2 ? s.toUpperCase() : NAMES[s.toLowerCase()] || s.toUpperCase();
};

// settings/deliveryZones (new or old format) -> the regions of one country: { northern: { name, districts: [...] } }
function regionsOf(data, country) {
  if (data?.countries) return data.countries[toCode(country)]?.regions || {};
  if (data?.regions) return data.regions; // old format: Ghana only
  return null;
}

async function loadDoc() {
  if (mem && Date.now() - mem.at < TTL) return mem.data;
  try {
    const raw = sessionStorage.getItem(KEY);
    if (raw) {
      const c = JSON.parse(raw);
      if (c && Date.now() - c.at < TTL) { mem = c; return c.data; }
    }
  } catch {}
  if (!inflight) {
    inflight = getDoc(doc(db, "settings", "deliveryZones"))
      .then((snap) => {
        const data = snap.exists() ? snap.data() : null;
        mem = { at: Date.now(), data };
        try { sessionStorage.setItem(KEY, JSON.stringify(mem)); } catch {}
        return data;
      })
      .catch(() => null) // errors are not cached
      .finally(() => { inflight = null; });
  }
  return inflight;
}

export async function loadDeliveryZones(country = "GH") {
  const data = await loadDoc();
  return regionsOf(data, country) || (toCode(country) === "GH" ? GHANA_REGIONS : {});
}

// null (unknown) | { available:false } | { available:true, fee }
// (the real delivery fee is worked out on the server: use useDeliveryQuote for prices)
export function lookupDeliveryInfo(regions, region, city) {
  if (!region || !city || !regions) return null;
  const entry = Object.entries(regions).find(([k]) => zoneKey(k) === zoneKey(region));
  if (!entry) return null;
  const d = (entry[1].districts || []).find((x) => zoneKey(x.value) === zoneKey(city));
  if (!d) return null;
  if (!d.available) return { available: false };
  return { available: true, fee: Number(d.deliveryFee) || 0 };
}

export default function useDeliveryZones(country = "GH") {
  const [regions, setRegions] = useState(null);
  useEffect(() => {
    let alive = true;
    loadDeliveryZones(country).then((r) => alive && setRegions(r));
    return () => { alive = false; };
  }, [country]);
  return { regions, loading: !regions };
}