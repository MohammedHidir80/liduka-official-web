// أَعُوذُ بِاللَّهِ مِنَ الشَّيْطَانِ الرَّجِيمِ  (A'udhu billahi minash-shaytanir-rajim)
// بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ  (Bismillahir-Rahmanir-Rahim)


// app/vendors/[id]/layout.js
// Link preview (Open Graph) for a vendor's store link: pasting liduka.com/vendors/<username> in WhatsApp, iMessage, Facebook, X...
// shows the store's cover or profile photo and name. It does not change how the page looks.
// The link can hold the vendor's username or (older links) their account id.
// It reads the vendor with the public Firestore REST API (no login), and only uses name, photos, city and verified.

const SITE = (process.env.NEXT_PUBLIC_SITE_URL || "https://liduka.com").replace(/\/$/, "");
const PROJECT = process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID || "marketplaceapp-68f1a";
const BASE = `https://firestore.googleapis.com/v1/projects/${PROJECT}/databases/(default)/documents`;

const val = (f) => (f == null ? undefined : f.stringValue ?? f.booleanValue);

function shape(fields, id) {
  const f = fields || {};
  return {
    id,
    name: val(f.fullName) || "",
    username: val(f.username) || "",
    role: val(f.role) || "",
    status: val(f.status) || val(f.accountStatus) || "",
    avatar: val(f.avatarURL) || "",
    cover: val(f.coverURL) || "",
    city: val(f.city) || "",
    verified: !!val(f.verified),
  };
}

async function getVendor(param) {
  try {
    const raw = decodeURIComponent(String(param || "")).trim();
    if (raw.length >= 20) {
      // an account id
      const res = await fetch(`${BASE}/users/${encodeURIComponent(raw)}`, { next: { revalidate: 300 } });
      if (!res.ok) return null;
      return shape((await res.json()).fields, raw);
    }
    // a username
    const res = await fetch(`${BASE}:runQuery`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        structuredQuery: {
          from: [{ collectionId: "users" }],
          where: {
            compositeFilter: {
              op: "AND",
              filters: [
                { fieldFilter: { field: { fieldPath: "username" }, op: "EQUAL", value: { stringValue: raw.replace(/^@/, "").toLowerCase() } } },
                { fieldFilter: { field: { fieldPath: "role" }, op: "EQUAL", value: { stringValue: "vendor" } } },
              ],
            },
          },
          limit: 1,
        },
      }),
      next: { revalidate: 300 },
    });
    if (!res.ok) return null;
    const hit = (await res.json()).find((r) => r.document);
    if (!hit) return null;
    return shape(hit.document.fields, hit.document.name.split("/").pop());
  } catch {
    return null;
  }
}

export async function generateMetadata({ params }) {
  const { id: param } = await params; // works whether params is a promise (Next 15) or a plain object (Next 14)
  const v = await getVendor(param);
  const generic = { metadataBase: new URL(SITE), title: "liduka", description: "Shop from trusted vendors across Africa on liduka." };
  if (!v || !v.name || v.role !== "vendor" || ["suspended", "banned"].includes(String(v.status).toLowerCase())) return generic;

  const title = `${v.name}${v.verified ? " ✓" : ""}${v.username ? ` (@${v.username})` : ""} · Shop on liduka`;
  const description = `Browse ${v.name}'s products${v.city ? ` from ${v.city}` : ""} on liduka.`;
  const url = `${SITE}/vendors/${v.username || v.id}`;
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