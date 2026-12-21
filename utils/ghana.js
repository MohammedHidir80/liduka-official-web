// أَعُوذُ بِاللَّهِ مِنَ الشَّيْطَانِ الرَّجِيمِ  (A'udhu billahi minash-shaytanir-rajim)
// بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ  (Bismillahir-Rahmanir-Rahim)

// utils/ghana.js
import { GHANA_REGIONS } from "@/data/ghana";
import { normRegion } from "@/utils/location";

const zk = (s) => String(s || "").toLowerCase().replace(/\s*region\s*$/, "").trim().replace(/[\s_-]+/g, "_");
const pretty = (s) => String(s || "").replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
const pick = (obj, key) => obj?.[key] || obj?.[Object.keys(obj || {}).find((k) => zk(k) === zk(key))];

// `regions` (optional) = live zones from useDeliveryZones. Without it the old fixed list is used.
// "tamale_metro" -> "Tamale Metro"
export const districtLabel = (region, city, regions) => {
  const key = normRegion(region);
  for (const src of [regions, GHANA_REGIONS]) {
    const d = pick(src, key)?.districts?.find((x) => x.value === city);
    if (d?.label) return d.label;
  }
  return pretty(city);
};

// "northern" -> "Northern"
export const regionLabel = (region, regions) => {
  const key = normRegion(region);
  return pick(regions, key)?.name || pick(GHANA_REGIONS, key)?.name || pretty(key);
};