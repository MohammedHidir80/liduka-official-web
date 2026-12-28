// utils/downloadMedia.js — asks the server for a watermarked copy (liduka logo + the vendor's @username) and saves it.
// The server makes each copy once and keeps it, so a repeat download is quick. Videos can take a little while the first time.
import { getApp } from "firebase/app";
import { getFunctions, httpsCallable } from "firebase/functions";

export async function downloadWatermarked(productId, url) {
  const call = httpsCallable(getFunctions(getApp()), "getWatermarkedMedia", { timeout: 540000 });
  const { data } = await call({ productId, url });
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