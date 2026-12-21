// أَعُوذُ بِاللَّهِ مِنَ الشَّيْطَانِ الرَّجِيمِ  (A'udhu billahi minash-shaytanir-rajim)
// بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ  (Bismillahir-Rahmanir-Rahim)


// app/vendors/[id]/layout.js
// Link preview (Open Graph) for a vendor's store link: pasting liduka.com/vendors/<id> in WhatsApp, iMessage, Facebook, X...
// shows the store's cover or profile photo and name. It does not change how the page looks.
// It reads the vendor with the public Firestore REST API (no login), and only uses name, photos, city and verified.

const SITE = (process.env.NEXT_PUBLIC_SITE_URL || "https://liduka-official-web.vercel.app").replace(/\/$/, "");
const PROJECT = process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID || "marketplaceapp-68f1a";

const val = (f) => (f == null ? undefined : f.stringValue ?? f.booleanValue);

async function getVendor(id) {
  try {
    const res = await fetch(`https://firestore.googleapis.com/v1/projects/${PROJECT}/databases/(default)/documents/users/${encodeURIComponent(id)}`, { next: { revalidate: 300 } });
    if (!res.ok) return null;
    const f = (await res.json()).fields || {};
    return {
      name: val(f.fullName) || "",
      role: val(f.role) || "",
      status: val(f.status) || val(f.accountStatus) || "",
      avatar: val(f.avatarURL) || "",
      cover: val(f.coverURL) || "",
      city: val(f.city) || "",
      verified: !!val(f.verified),
    };
  } catch {
    return null;
  }
}

export async function generateMetadata({ params }) {
  const { id } = await params; // works whether params is a promise (Next 15) or a plain object (Next 14)
  const v = await getVendor(id);
  const generic = { metadataBase: new URL(SITE), title: "liduka", description: "Shop from trusted vendors across Africa on Liduka." };
  if (!v || !v.name || v.role !== "vendor" || ["suspended", "banned"].includes(String(v.status).toLowerCase())) return generic;

  const title = `${v.name}${v.verified ? " ✓" : ""} · Shop on liduka`;
  const description = `Browse ${v.name}'s products${v.city ? ` from ${v.city}` : ""} on liduka.`;
  const url = `${SITE}/vendors/${id}`;
  const img = v.cover || v.avatar;
  const images = img ? [{ url: img, alt: v.name }] : undefined;
  return {
    metadataBase: new URL(SITE),
    title,
    description,
    alternates: { canonical: url },
    openGraph: { type: "website", siteName: "liduka", url, title, description, images },
    twitter: { card: images ? "summary_large_image" : "summary", title, description, images: img ? [img] : undefined },
  };
}

export default function VendorStoreLayout({ children }) {
  return children;
}