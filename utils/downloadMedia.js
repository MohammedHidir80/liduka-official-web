// utils/downloadMedia.js — asks the server for a watermarked copy (liduka logo + the vendor's @username) and saves it.
// The server makes each copy once and keeps it, so a repeat download is quick. Videos can take a little while the first time.
// onProgress(percent 0-100) is optional. The percentage is an ESTIMATE while the server prepares the file (it cannot
// report progress); it reaches 100 when the browser starts saving the file.
import { getApp } from "firebase/app";
import { getFunctions, httpsCallable } from "firebase/functions";

export async function downloadWatermarked(productId, url, onProgress) {
  let last = -1;
  const report = (p) => {
    const pct = Math.max(0, Math.min(100, Math.round(p * 100)));
    if (pct !== last) { last = pct; try { onProgress && onProgress(pct); } catch { /* UI gone */ } }
  };
  report(0);
  let est = 0;
  const tick = setInterval(() => { est += (0.92 - est) * 0.05; report(est); }, 300); // creeps towards 92%, never claims to be done early
  let data;
  try {
    const call = httpsCallable(getFunctions(getApp()), "getWatermarkedMedia", { timeout: 540000 });
    ({ data } = await call({ productId, url }));
  } finally { clearInterval(tick); }
  report(1);
  const a = document.createElement("a");
  a.href = data.url; // the file is served as an attachment, so the browser saves it
  a.download = data.name || "liduka";
  a.rel = "noopener";
  document.body.appendChild(a);
  a.click();
  a.remove();
}

export const downloadError = (e) => {
  const m = String(e?.message || "");
  if (e?.code === "functions/unauthenticated") return "Please sign in to download.";
  if (e?.code === "functions/not-found" && /function/i.test(m)) return "Downloads aren't available yet.";
  return m && m.length < 140 ? m : "Could not download. Please try again.";
};