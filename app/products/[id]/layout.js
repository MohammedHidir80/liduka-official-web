// أَعُوذُ بِاللَّهِ مِنَ الشَّيْطَانِ الرَّجِيمِ  (A'udhu billahi minash-shaytanir-rajim)
// بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ  (Bismillahir-Rahmanir-Rahim)

// app/products/[id]/layout.js
// Server-side link preview (Open Graph): when someone pastes a product link in WhatsApp, iMessage, Facebook, X, etc.
// the app that reads the link sees the product photo, name and price. It does not change how the page looks.
// It reads the product with the public Firestore REST API (no login), so product reads must be public in your Firestore rules.

const SITE = (process.env.NEXT_PUBLIC_SITE_URL || "https://liduka.com").replace(/\/$/, "");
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
      images,
      totalStock: Number(val(f.totalStock) ?? val(f.stock) ?? 0) || 0,
    };
  } catch {
    return null;
  }
}

export async function generateMetadata({ params }) {
  const { id } = await params; // works whether params is a promise (Next 15) or a plain object (Next 14)
  const p = await getProduct(id);
  if (!p || !p.name || p.status === "suspended" || p.status === "banned") {
    return { metadataBase: new URL(SITE), title: "liduka", description: "Shop from trusted vendors across Africa on liduka." };
  }
  const price = `${SYMBOL[p.currency] || `${p.currency} `}${p.price.toLocaleString("en-US", { maximumFractionDigits: 2 })}`;
  const title = `${p.name} · ${price}`;
  const description = (p.description ? `${p.description}`.replace(/\s+/g, " ").slice(0, 150) : "Buy it on liduka.");
  const url = `${SITE}/products/${id}`;
  const images = p.image ? [{ url: p.image, alt: p.name }] : undefined;
  return {
    metadataBase: new URL(SITE),
    title,
    description,
    alternates: { canonical: url },
    // og:type "og:product" + the price/availability tags below are what Pinterest Rich Pins read (price and stock on the pin).
    openGraph: { type: "og:product", siteName: "liduka", url, title, description, images },
    other: {
      "product:price:amount": p.price.toFixed(2),
      "product:price:currency": p.currency,
      "og:availability": p.totalStock > 0 ? "instock" : "out of stock",
    },
    twitter: { card: images ? "summary_large_image" : "summary", title, description, images: images ? [p.image] : undefined },
  };
}

// The product page itself works out the price in the shopper's currency in the browser. Search engines and Google
// Merchant Center read THIS instead: the product with the vendor's own price and currency, the same numbers we send to
// Google Merchant Center. It is the same for every visitor (no special treatment for crawlers).
export default async function ProductLayout({ children, params }) {
  const { id } = await params;
  const p = await getProduct(id);
  const live = p && p.name && p.price > 0 && p.status === "active";
  const ld = live && {
    "@context": "https://schema.org",
    "@type": "Product",
    name: p.name,
    description: p.description ? p.description.replace(/\s+/g, " ").slice(0, 500) : p.name,
    image: p.images.length ? p.images.slice(0, 5) : p.image ? [p.image] : undefined,
    sku: id,
    url: `${SITE}/products/${id}`,
    offers: {
      "@type": "Offer",
      url: `${SITE}/products/${id}`,
      price: p.price.toFixed(2),
      priceCurrency: p.currency,
      itemCondition: "https://schema.org/NewCondition",
      availability: p.totalStock > 0 ? "https://schema.org/InStock" : "https://schema.org/OutOfStock",
    },
  };
  return (
    <>
      {ld && <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ld).replace(/</g, "\\u003c") }} />}
      {children}
    </>
  );
}