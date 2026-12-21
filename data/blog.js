// أَعُوذُ بِاللَّهِ مِنَ الشَّيْطَانِ الرَّجِيمِ  (A'udhu billahi minash-shaytanir-rajim)
// بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ  (Bismillahir-Rahmanir-Rahim)

// data/blog.js — DEMO blog content. Later the admin panel will write real posts and this file is replaced by a Firestore read.
export const BLOG_CATEGORIES = [
  { key: "company-news", label: "Company News", desc: "Official Liduka announcements and updates", icon: "📣", from: "#1877F2", to: "#0a4fc4" },
  { key: "shopping-guides", label: "Shopping Guides", desc: "Tips for safe and convenient online shopping", icon: "🛍️", from: "#0ea5e9", to: "#0369a1" },
  { key: "vendor-stories", label: "Vendor Stories", desc: "Stories about businesses selling on Liduka", icon: "🏪", from: "#1f2937", to: "#0b1220" },
  { key: "business-smes", label: "Business & SMEs", desc: "Articles about entrepreneurship and small businesses", icon: "📈", from: "#4f46e5", to: "#3730a3" },
  { key: "updates", label: "Updates", desc: "New features, improvements and platform announcements", icon: "✨", from: "#2563eb", to: "#1e3a8a" },
];

export const catOf = (key) => BLOG_CATEGORIES.find((c) => c.key === key) || BLOG_CATEGORIES[0];

export const readTime = (post) => {
  const words = (post.body || []).map((b) => (b.text || (b.items || []).join(" ") || "")).join(" ").split(/\s+/).length;
  return Math.max(1, Math.round(words / 200));
};

export const fmtDate = (iso) =>
  new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });

export const POSTS = [
  {
    slug: "welcome-to-liduka",
    title: "Welcome to Liduka: one marketplace for all of Africa",
    excerpt: "Why we are building a marketplace where anyone can buy and sell safely, from Accra to Nairobi, Lagos and Cape Town.",
    category: "company-news", featured: true, author: "The Liduka Team", date: "2026-12-10", cover: "",
    body: [
      { type: "p", text: "Today we are opening the doors of Liduka, a marketplace built for African buyers and sellers. Our goal is simple: make it easy to find what you need, and easy for any business to sell it." },
      { type: "h2", text: "Why Liduka" },
      { type: "p", text: "Too many good businesses are invisible online, and too many shoppers worry about paying for something they may never receive. Liduka holds your payment safely until your order arrives." },
      { type: "list", items: ["Pay with mobile money or your wallet", "Your money is protected until delivery", "Vendors get paid in their own currency"] },
      { type: "quote", text: "A great marketplace is one where a small shop and a big brand are one tap apart." },
      { type: "p", text: "We are only getting started. Follow this blog for news, guides and stories from the people who make Liduka." },
    ],
  },
  {
    slug: "shop-safely-online-7-tips",
    title: "7 tips to shop safely online",
    excerpt: "From checking vendor profiles to paying inside the app, here is how to buy with confidence.",
    category: "shopping-guides", author: "Liduka Support", date: "2026-12-08", cover: "",
    body: [
      { type: "p", text: "Online shopping is convenient, and a few simple habits make it safer too." },
      { type: "h2", text: "Before you buy" },
      { type: "list", items: ["Read the product reviews and ratings", "Check how long the vendor has been on Liduka", "Look at the photos closely and read the full description"] },
      { type: "h2", text: "When you pay" },
      { type: "p", text: "Always pay inside Liduka. Never send money to a vendor outside the app, because only in-app payments are protected." },
      { type: "quote", text: "If a deal sounds too good to be true, ask the vendor a question first." },
    ],
  },
  {
    slug: "how-ama-grew-her-fabric-shop",
    title: "How Ama grew her fabric shop from a market stall to 500 orders",
    excerpt: "Meet the Kumasi vendor who now ships her colourful prints to customers across the country.",
    category: "vendor-stories", author: "Liduka Stories", date: "2026-12-05", cover: "",
    body: [
      { type: "p", text: "Ama started selling kente and wax prints at a market stall in Kumasi. Two years later, most of her sales come from people she has never met." },
      { type: "h2", text: "The first online sale" },
      { type: "p", text: "She uploaded ten photos on a Sunday evening. By Tuesday she had her first order from Takoradi." },
      { type: "quote", text: "I never knew so many people were looking for exactly what I make." },
      { type: "p", text: "Her advice to new vendors: take clear photos, answer messages fast, and keep your stock up to date." },
    ],
  },
  {
    slug: "pricing-your-products-for-profit",
    title: "Pricing your products for profit: a simple guide for small sellers",
    excerpt: "Know your costs, pick a margin, and avoid the common pricing mistakes that eat into your earnings.",
    category: "business-smes", author: "Liduka Business Desk", date: "2026-12-02", cover: "",
    body: [
      { type: "p", text: "Price too low and you work hard for nothing. Price too high and customers go elsewhere. Here is a simple way to find the middle." },
      { type: "h2", text: "Start with your real cost" },
      { type: "list", items: ["What you paid for the item or materials", "Packaging and transport", "Your time", "Platform and payment fees"] },
      { type: "h2", text: "Then add your margin" },
      { type: "p", text: "Most small sellers aim for a margin of 20% to 40%. Check what similar products sell for and adjust from there." },
    ],
  },
  {
    slug: "wholesale-prices-now-live",
    title: "New: wholesale prices and delivery sizes for vendors",
    excerpt: "Offer lower prices to buyers who order more, and set a delivery size so fees are fair for everyone.",
    category: "updates", author: "Liduka Product", date: "2026-11-28", cover: "",
    body: [
      { type: "p", text: "Vendors can now add a wholesale price when they upload a product, and choose a delivery size for each item." },
      { type: "list", items: ["Set a minimum quantity and a lower price per item", "Pick Small, Medium, Large or Heavy delivery size", "Crop your photos to fit the product card"] },
      { type: "p", text: "Update your products from the vendor dashboard to start using them today." },
    ],
  },
  {
    slug: "build-trust-with-your-customers",
    title: "Five ways to build trust with your first customers",
    excerpt: "Reviews, quick replies and honest photos: small things that turn first-time buyers into regulars.",
    category: "business-smes", author: "Liduka Business Desk", date: "2026-11-24", cover: "",
    body: [
      { type: "p", text: "Trust is the most valuable thing a small business has. Here is how to earn it early." },
      { type: "list", items: ["Reply to messages within a few hours", "Use real photos of your own products", "Describe sizes and colours honestly", "Pack orders neatly", "Ask happy customers for a review"] },
    ],
  },
  {
    slug: "using-your-liduka-wallet",
    title: "How to top up and use your Liduka wallet",
    excerpt: "A quick walkthrough of adding money, paying for orders and getting refunds back into your wallet.",
    category: "shopping-guides", author: "Liduka Support", date: "2026-11-20", cover: "",
    body: [
      { type: "p", text: "Your wallet is the fastest way to pay on Liduka. Top it up once and check out in seconds." },
      { type: "h2", text: "Adding money" },
      { type: "p", text: "Open Wallet, tap Deposit, enter an amount and pay with mobile money." },
      { type: "h2", text: "Refunds" },
      { type: "p", text: "If an order is cancelled or returned, the money goes straight back to your wallet." },
    ],
  },
];