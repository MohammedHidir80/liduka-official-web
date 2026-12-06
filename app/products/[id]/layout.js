// app/products/[id]/layout.js
// Server-side link preview (Open Graph): when someone pastes a product link in WhatsApp, iMessage, Facebook, X, etc.
// the app that reads the link sees the product photo, name and price. It does not change how the page looks.
// It reads the product with the public Firestore REST API (no login), so product reads must be public in your Firestore rules.

const SITE = (process.env.NEXT_PUBLIC_SITE_URL || "https://liduka-official-web.vercel.app").replace(/\/$/, "");
const PROJECT = process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID || "marketplaceapp-68f1a";
const SYMBOL = { GHS: "₵", NGN: "₦", KES: "KSh ", ZAR: "R" };

const val = (f) => (f == null ? undefined : f.stringValue ?? f.doubleValue ?? (f.integerValue != null ? Number(f.integerValue) : undefined));

async function getProduct(id) {
  try {
    const res = await fetch(`https://firestore.googleapis.com/v1/projects/${PROJECT}/databases/(default)/documents/products/${encodeURIComponent(id)}`, { next: { revalidate: 300 } });
    if (!res.ok) return null;
    const f = (await res.json()).fields || {};
    const images = (f.images?.arrayValue?.values || []).map((v) => v.stringValue).filter(Boolean);
    return {
      name: val(f.name) || val(f.title) || "",
      description: val(f.description) || "",
      price: Number(val(f.price)) || 0,
      currency: val(f.currency) || "GHS",
      status: val(f.status) || "active",
      image: images[0] || val(f.image) || val(f.imageUrl) || "",
    };
  } catch {
    return null;
  }
}

export async function generateMetadata({ params }) {
  const { id } = await params; // works whether params is a promise (Next 15) or a plain object (Next 14)
  const p = await getProduct(id);
  if (!p || !p.name || p.status === "suspended" || p.status === "banned") {
    return { metadataBase: new URL(SITE), title: "Liduka", description: "Shop from trusted vendors across Africa on Liduka." };
  }
  const price = `${SYMBOL[p.currency] || `${p.currency} `}${p.price.toLocaleString("en-US", { maximumFractionDigits: 2 })}`;
  const title = `${p.name} · ${price}`;
  const description = (p.description ? `${p.description}`.replace(/\s+/g, " ").slice(0, 150) : "Buy it on Liduka.");
  const url = `${SITE}/products/${id}`;
  const images = p.image ? [{ url: p.image, alt: p.name }] : undefined;
  return {
    metadataBase: new URL(SITE),
    title,
    description,
    alternates: { canonical: url },
    openGraph: { type: "website", siteName: "Liduka", url, title, description, images },
    twitter: { card: images ? "summary_large_image" : "summary", title, description, images: images ? [p.image] : undefined },
  };
}

export default function ProductLayout({ children }) {
  return children;
}