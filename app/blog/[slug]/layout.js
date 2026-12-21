// أَعُوذُ بِاللَّهِ مِنَ الشَّيْطَانِ الرَّجِيمِ  (A'udhu billahi minash-shaytanir-rajim)
// بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ  (Bismillahir-Rahmanir-Rahim)

// app/blog/[slug]/layout.js
// Link preview (Open Graph) for blog articles: when someone shares an article link on WhatsApp, Facebook, X, iMessage,
// LinkedIn, Telegram or Slack, the preview shows the article's cover photo (or a branded picture with its title),
// the title and the summary. It does not change how the page looks.
// It reads the article with the public Firestore REST API (no login). Published blog posts are public in the rules.

const SITE = (process.env.NEXT_PUBLIC_SITE_URL || "https://liduka.com").replace(/\/$/, "");
const PROJECT = process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID || "marketplaceapp-68f1a";

const val = (f) => (f == null ? undefined : f.stringValue ?? f.doubleValue ?? (f.integerValue != null ? Number(f.integerValue) : undefined) ?? f.booleanValue);

async function getPost(slug) {
  try {
    const res = await fetch(`https://firestore.googleapis.com/v1/projects/${PROJECT}/databases/(default)/documents:runQuery`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        structuredQuery: {
          from: [{ collectionId: "blog" }],
          where: { compositeFilter: { op: "AND", filters: [
            { fieldFilter: { field: { fieldPath: "slug" }, op: "EQUAL", value: { stringValue: String(slug) } } },
            { fieldFilter: { field: { fieldPath: "status" }, op: "EQUAL", value: { stringValue: "published" } } },
          ] } },
          limit: 1,
        },
      }),
      next: { revalidate: 300 },
    });
    if (!res.ok) return null;
    const f = (await res.json())?.[0]?.document?.fields;
    if (!f) return null;
    const date = val(f.date) || "";
    if (date && new Date(date) > new Date()) return null; // scheduled for later: not public yet
    return {
      title: val(f.title) || "",
      excerpt: val(f.excerpt) || "",
      cover: val(f.cover) || "",
      author: val(f.author) || "The Liduka Team",
      category: val(f.category) || "",
      date,
    };
  } catch {
    return null;
  }
}

export async function generateMetadata({ params }) {
  const { slug } = await params; // works whether params is a promise (Next 15) or a plain object (Next 14)
  const p = await getPost(slug);
  if (!p || !p.title) {
    return { metadataBase: new URL(SITE), title: "Blog | Liduka", description: "News, shopping guides and vendor stories from Liduka." };
  }
  const url = `${SITE}/blog/${slug}`;
  const description = p.excerpt.replace(/\s+/g, " ").slice(0, 200);
  // the article's own photo if it has one, otherwise a branded picture made from its title
  const image = p.cover || `${SITE}/og/blog?slug=${encodeURIComponent(slug)}`;
  const images = [{ url: image, width: 1200, height: 630, alt: p.title }];
  return {
    metadataBase: new URL(SITE),
    title: `${p.title} | Liduka Blog`,
    description,
    alternates: { canonical: url },
    openGraph: {
      type: "article", siteName: "Liduka", url, title: p.title, description, images,
      ...(p.date ? { publishedTime: new Date(p.date).toISOString() } : {}),
      authors: [p.author],
    },
    twitter: { card: "summary_large_image", title: p.title, description, images: [image] },
  };
}

// Search-engine data for the article (schema.org BlogPosting)
export default async function BlogArticleLayout({ children, params }) {
  const { slug } = await params;
  const p = await getPost(slug);
  const ld = p && p.title && {
    "@context": "https://schema.org",
    "@type": "BlogPosting",
    headline: p.title.slice(0, 110),
    description: p.excerpt,
    image: p.cover || `${SITE}/og/blog?slug=${encodeURIComponent(slug)}`,
    author: { "@type": "Organization", name: p.author },
    publisher: { "@type": "Organization", name: "Liduka", url: SITE },
    datePublished: p.date ? new Date(p.date).toISOString() : undefined,
    mainEntityOfPage: `${SITE}/blog/${slug}`,
  };
  return (
    <>
      {ld && <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ld).replace(/</g, "\\u003c") }} />}
      {children}
    </>
  );
}