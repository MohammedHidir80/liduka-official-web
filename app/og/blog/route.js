// أَعُوذُ بِاللَّهِ مِنَ الشَّيْطَانِ الرَّجِيمِ  (A'udhu billahi minash-shaytanir-rajim)
// بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ  (Bismillahir-Rahmanir-Rahim)

// app/og/blog/route.js — the branded 1200x630 picture used in link previews for blog articles WITHOUT a cover photo
// (and for the blog home page). /og/blog?slug=<article>  or  /og/blog  for the general blog card.
import { ImageResponse } from "next/og";

const PROJECT = process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID || "marketplaceapp-68f1a";
const BLUE = "#1877F2";
const LABELS = { "company-news": "Company News", "shopping-guides": "Shopping Guides", "vendor-stories": "Vendor Stories", "business-smes": "Business & SMEs", updates: "Updates" };
const val = (f) => (f == null ? undefined : f.stringValue);

async function getPost(slug) {
  try {
    const res = await fetch(`https://firestore.googleapis.com/v1/projects/${PROJECT}/databases/(default)/documents:runQuery`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        structuredQuery: {
          from: [{ collectionId: "blog" }],
          where: { compositeFilter: { op: "AND", filters: [
            { fieldFilter: { field: { fieldPath: "slug" }, op: "EQUAL", value: { stringValue: slug } } },
            { fieldFilter: { field: { fieldPath: "status" }, op: "EQUAL", value: { stringValue: "published" } } },
          ] } },
          limit: 1,
        },
      }),
    });
    const f = (await res.json())?.[0]?.document?.fields;
    return f ? { title: val(f.title) || "", author: val(f.author) || "", category: val(f.category) || "" } : null;
  } catch { return null; }
}

export async function GET(req) {
  const slug = new URL(req.url).searchParams.get("slug") || "";
  const post = slug ? await getPost(slug) : null;
  const title = (post?.title || "News, guides and stories").slice(0, 110);
  const tag = post ? LABELS[post.category] || "Blog" : "The Liduka Blog";
  const size = title.length > 70 ? 54 : title.length > 40 ? 64 : 76;

  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "space-between", background: "#0b0f19", padding: 72, position: "relative", color: "white" }}>
        <div style={{ position: "absolute", right: -140, top: -160, width: 520, height: 520, borderRadius: 520, background: BLUE, opacity: 0.35 }} />
        <div style={{ display: "flex", alignItems: "center" }}>
          <div style={{ display: "flex", fontSize: 54, fontWeight: 900 }}>
            <span>lidu</span><span style={{ color: BLUE }}>ka</span>
          </div>
          <div style={{ display: "flex", marginLeft: 18, padding: "6px 18px", borderRadius: 40, background: "rgba(255,255,255,0.14)", fontSize: 26, fontWeight: 700 }}>Blog</div>
        </div>
        <div style={{ display: "flex", flexDirection: "column" }}>
          <div style={{ display: "flex", alignSelf: "flex-start", padding: "8px 22px", borderRadius: 40, background: BLUE, fontSize: 26, fontWeight: 800, marginBottom: 26 }}>{tag}</div>
          <div style={{ display: "flex", fontSize: size, fontWeight: 900, lineHeight: 1.1 }}>{title}</div>
        </div>
        <div style={{ display: "flex", fontSize: 28, color: "rgba(255,255,255,0.65)" }}>{post?.author ? `By ${post.author}` : "liduka.com"}</div>
      </div>
    ),
    { width: 1200, height: 630 }
  );
}