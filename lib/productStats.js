// أَعُوذُ بِاللَّهِ مِنَ الشَّيْطَانِ الرَّجِيمِ  (A'udhu billahi minash-shaytanir-rajim)
// بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ  (Bismillahir-Rahmanir-Rahim)


// lib/productStats.js (web) — counts what signed-in shoppers see, for the vendor's impressions / views numbers.
// Ids are queued and sent in ONE call when the tab is hidden, after ~40 products, or after 60 seconds.
// A product is counted once per person per day (remembered in this browser). Guests are not counted.
import { httpsCallable } from "firebase/functions";
import { functions } from "@/lib/firebase";

const KEY = "liduka_stats_seen";
const today = () => new Date().toISOString().slice(0, 10);
const queue = { imp: new Set(), view: new Set() };
let seen = null;
let uidNow = null;
let timer = null;

function load() {
  if (seen && seen.day === today()) return seen;
  let saved = null;
  try { saved = JSON.parse(localStorage.getItem(KEY) || "null"); } catch {}
  seen = saved && saved.day === today()
    ? { day: saved.day, imp: new Set(saved.imp || []), view: new Set(saved.view || []) }
    : { day: today(), imp: new Set(), view: new Set() };
  return seen;
}
function persist() {
  try { localStorage.setItem(KEY, JSON.stringify({ day: seen.day, imp: [...seen.imp], view: [...seen.view] })); } catch {}
}

async function flush() {
  clearTimeout(timer); timer = null;
  if (!uidNow || (!queue.imp.size && !queue.view.size)) return;
  const impressions = [...queue.imp].slice(0, 50);
  const views = [...queue.view].slice(0, 50);
  queue.imp.clear(); queue.view.clear();
  persist();
  try { await httpsCallable(functions, "recordProductStats")({ impressions, views }); }
  catch (e) { console.log("Stats error:", e?.code); } // never bother the shopper
}

function add(kind, uid, id) {
  if (typeof window === "undefined" || !uid || !id) return; // guests are not counted
  uidNow = uid;
  const s = load();
  id = String(id);
  if (s[kind].has(id)) return;
  s[kind].add(id);
  queue[kind].add(id);
  if (queue.imp.size + queue.view.size >= 40) flush();
  else if (!timer) timer = setTimeout(flush, 60000);
}

export const trackImpression = (uid, id) => add("imp", uid, id);
export const trackView = (uid, id) => add("view", uid, id);

if (typeof document !== "undefined") {
  document.addEventListener("visibilitychange", () => { if (document.visibilityState === "hidden") flush(); });
}