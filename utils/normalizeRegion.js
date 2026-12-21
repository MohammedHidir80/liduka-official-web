// أَعُوذُ بِاللَّهِ مِنَ الشَّيْطَانِ الرَّجِيمِ  (A'udhu billahi minash-shaytanir-rajim)
// بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ  (Bismillahir-Rahmanir-Rahim)


// utils/normalizeRegion.js
// Same logic as mobile: "Northern Region" -> "northern"
export const normalizeRegion = (region = "") => {
  return String(region || "")
    .toLowerCase()
    .replace(" region", "")
    .trim();
};