// أَعُوذُ بِاللَّهِ مِنَ الشَّيْطَانِ الرَّجِيمِ  (A'udhu billahi minash-shaytanir-rajim)
// بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ  (Bismillahir-Rahmanir-Rahim)


// app/blog/layout.js — page title and link preview for the blog home. (Each article has its own, in app/blog/[slug]/layout.js.)
const SITE = (process.env.NEXT_PUBLIC_SITE_URL || "https://liduka.com").replace(/\/$/, "");
const TITLE = "The Liduka Blog: news, guides and stories";
const DESC = "News, shopping guides and vendor stories from Liduka, the marketplace for Africa.";

export const metadata = {
  metadataBase: new URL(SITE),
  title: "Blog | Liduka",
  description: DESC,
  alternates: { canonical: `${SITE}/blog` },
  openGraph: { type: "website", siteName: "Liduka", url: `${SITE}/blog`, title: TITLE, description: DESC, images: [{ url: `${SITE}/og/blog`, width: 1200, height: 630, alt: "The Liduka Blog" }] },
  twitter: { card: "summary_large_image", title: TITLE, description: DESC, images: [`${SITE}/og/blog`] },
};
export default function BlogLayout({ children }) { return children; }