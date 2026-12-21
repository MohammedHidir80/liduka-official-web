// أَعُوذُ بِاللَّهِ مِنَ الشَّيْطَانِ الرَّجِيمِ  (A'udhu billahi minash-shaytanir-rajim)
// بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ  (Bismillahir-Rahmanir-Rahim)

// utils/addresses.js
import { GHANA_REGIONS } from "@/data/ghana";
import { normCity, normRegion } from "@/utils/location";
import { normalizePhone, isValidPhone } from "@/utils/phone";

// Same two slots as mobile: Home = address1, Work = address2
export const ADDRESS_KEYS = ["address1", "address2"];

export const EMPTY_ADDRESS = {
  phone: "",
  region: "",
  city: "",
  street: "",
  gps: { latitude: null, longitude: null },
};

// `regions` = the live zones from useDeliveryZones (settings/deliveryZones).
// If it is left out, the old fixed list is used, so older callers keep working.
const R = (regions) => regions || GHANA_REGIONS;
const zk = (s) => String(s || "").toLowerCase().replace(/\s*region\s*$/, "").trim().replace(/[\s_-]+/g, "_");

// "Tamale", "Tamale Metro", "Tamale Metropolitan Assembly" all compare as "tamale"
export const looseName = (s) => {
  let v = String(s || "").toLowerCase().replace(/[^a-z0-9\s]/g, " ").replace(/\s+/g, " ").trim();
  let prev;
  do {
    prev = v;
    v = v.replace(/\s+(metro|metropolis|metropolitan|municipal|municipality|district|assembly)$/, "").trim();
  } while (v !== prev);
  return v;
};

// the real key of a region inside the zones ("" when unknown)
export const findRegionKey = (key, regions) => {
  const r = R(regions);
  if (r[key]) return key;
  const k = zk(key);
  return Object.keys(r).find((x) => zk(x) === k) || "";
};

export const regionOptionsFor = (regions) =>
  Object.entries(R(regions)).map(([key, r]) => ({ key, name: r.name || key }));
export const regionOptions = regionOptionsFor(null);

export const isKnownRegion = (key, regions) => !!findRegionKey(key, regions);
export const districtsFor = (regionKey, regions) =>
  R(regions)[findRegionKey(regionKey, regions)]?.districts || [];

// checkout only accepts addresses with these three
export const isAddressSet = (a) => !!(a?.street && a?.city && a?.region);

// Tries every place name from the GPS lookup (first = best). "Sagnarigu" or "Tamale" -> the district value.
export function matchDistrictAny(regionKey, places, regions) {
  const list = districtsFor(regionKey, regions);
  const names = (Array.isArray(places) ? places : [places]).map(looseName).filter(Boolean);
  for (const n of names) {
    const hit = list.find((d) => looseName(d.label) === n || looseName(String(d.value).replace(/_/g, " ")) === n);
    if (hit) return hit.value;
  }
  return "";
}

// "Tamale" (from the GPS lookup) -> "tamale_metro"
export function matchDistrict(regionKey, cityText, regions) {
  const exact = matchDistrictAny(regionKey, [cityText], regions);
  if (exact) return exact;
  const c = normCity(cityText);
  if (!c) return "";
  const hit = districtsFor(regionKey, regions).find((d) => {
    const label = normCity(d.label);
    const value = String(d.value).replace(/_/g, " ");
    return label === c || label.startsWith(c) || c.startsWith(label) || value === c || value.startsWith(c);
  });
  return hit?.value || "";
}

// Saved address -> form state
export function toForm(addr, fallbackPhone = "", regions) {
  const a = { ...EMPTY_ADDRESS, ...(addr || {}) };
  const norm = normRegion(a.region);
  const key = findRegionKey(norm, regions);
  const known = !!key;
  const districtOk = known && districtsFor(key, regions).some((d) => d.value === a.city);

  return {
    phone: a.phone || fallbackPhone,
    regionChoice: known ? key : norm ? "other" : "",
    regionText: known ? "" : norm,
    district: districtOk ? a.city : "",
    cityText: known ? "" : a.city || "",
    street: a.street || "",
    gps: { latitude: a.gps?.latitude ?? null, longitude: a.gps?.longitude ?? null },
    country: a.country || "",
  };
}

// Returns an error message, or "" when the form is complete
export function validateForm(form) {
  const phone = normalizePhone(form.phone);
  if (!phone) return "Phone number is required.";
  if (!isValidPhone(phone)) return "Please enter a valid phone number.";
  if (!form.regionChoice) return "Select your region.";

  if (form.regionChoice === "other") {
    if (!normRegion(form.regionText)) return "Enter your region.";
    if (!form.cityText.trim()) return "Enter your city or town.";
  } else if (!form.district) {
    return "Select your district.";
  }

  if (!form.street.trim()) return "Street address is required.";
  return "";
}

// Form state -> the object saved to Firestore (same shape as mobile)
export function fromForm(form) {
  const known = form.regionChoice && form.regionChoice !== "other";
  return {
    phone: normalizePhone(form.phone),
    region: known ? form.regionChoice : normRegion(form.regionText),
    city: known ? form.district : form.cityText.trim(),
    street: form.street.trim(),
    gps: {
      latitude: form.gps.latitude ?? null,
      longitude: form.gps.longitude ?? null,
    },
    ...(form.country ? { country: form.country } : {}),
  };
}