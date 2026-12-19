// app/robots.js — tells Google what it may crawl, and where the sitemap is.
const SITE = (process.env.NEXT_PUBLIC_SITE_URL || "https://liduka.com").replace(/\/$/, "");

export default function robots() {
  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        // private or account-only pages
        disallow: ["/vendor/", "/vendor", "/wallet", "/orders", "/checkout", "/cart", "/addresses", "/notifications", "/saved", "/login", "/forgot-password", "/verify-email", "/auth/", "/api/"],
      },
    ],
    sitemap: `${SITE}/sitemap.xml`,
    host: SITE,
  };
}