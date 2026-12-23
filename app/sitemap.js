// أَعُوذُ بِاللَّهِ مِنَ الشَّيْطَانِ الرَّجِيمِ  (A'udhu billahi minash-shaytanir-rajim)
// بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ  (Bismillahir-Rahmanir-Rahim)

// app/sitemap.js — the sitemap Google and Bing read at /sitemap.xml.
// It is built from your real data every hour, so new blog posts, products and vendors appear on their own
// (and deleted ones disappear). Nothing to edit by hand. The fixed pages are always listed, even if the database can't be read.
import { collection, getDocs, limit, query, where } from "firebase/firestore";
import { db } from "@/lib/firebase";

const SITE = (process.env.NEXT_PUBLIC_SITE_URL || "https://liduka.com").replace(/\/$/, "");
export const revalidate = 3600; // rebuilt at most once an hour

const when = (v) => {
  try {
    const d = v?.toDate ? v.toDate() : v ? new Date(v) : null;
    return d && !isNaN(d) ? d : undefined;
  } catch { return undefined; }
};

export default async function sitemap() {
  const now = new Date();
  // pages that always exist
  const items = [
    { url: `${SITE}/`, lastModified: now, changeFrequency: "daily", priority: 1 },
    { url: `${SITE}/vendors`, lastModified: now, changeFrequency: "daily", priority: 0.8 },
    { url: `${SITE}/blog`, lastModified: now, changeFrequency: "weekly", priority: 0.7 },
    { url: `${SITE}/terms`, changeFrequency: "yearly", priority: 0.2 },
  ];

  // published blog posts (future-dated ones stay out until their date)
  try {
    const s = await getDocs(query(collection(db, "blog"), where("status", "==", "published"), limit(1000)));
    s.docs.forEach((d) => {
      const p = d.data();
      const date = when(p.date);
      if (!p.slug || (date && date > now)) return;
      items.push({ url: `${SITE}/blog/${p.slug}`, lastModified: when(p.updatedAt) || date, changeFrequency: "monthly", priority: 0.6 });
    });
  } catch (e) { console.error("sitemap: blog failed", e); }

  // active products
  try {
    const s = await getDocs(query(collection(db, "products"), where("status", "==", "active"), limit(5000)));
    s.docs.forEach((d) => {
      const p = d.data();
      items.push({ url: `${SITE}/products/${d.id}`, lastModified: when(p.stockUpdatedAt) || when(p.createdAt), changeFrequency: "weekly", priority: 0.8 });
    });
  } catch (e) { console.error("sitemap: products failed", e); }

  // vendor stores (skipped quietly if the database doesn't allow listing vendors to visitors)
  try {
    const s = await getDocs(query(collection(db, "users"), where("role", "==", "vendor"), limit(2000)));
    s.docs.forEach((d) => {
      const v = d.data();
      if (["suspended", "banned"].includes(String(v.status || v.accountStatus || "").toLowerCase())) return;
      items.push({ url: `${SITE}/vendors/${d.id}`, changeFrequency: "weekly", priority: 0.5 });
    });
  } catch (e) { console.error("sitemap: vendors skipped", e?.code || e); }

  return items;
}