"use client";
// app/blog/page.js — blog home: featured article, category filters, recent articles.
import { useState } from "react";
import Link from "next/link";
import BlogCover from "@/components/BlogCover";
import { BLOG_CATEGORIES, catOf, fmtDate, readTime } from "@/data/blog";
import { useBlogPosts } from "@/hooks/useBlog";

const CatTag = ({ post }) => (
  <span className="rounded-full bg-brand-50 px-2.5 py-1 text-[11px] font-extrabold uppercase tracking-wide text-brand-600">{catOf(post.category).label}</span>
);

export default function BlogPage() {
  const [cat, setCat] = useState("all");
  const { posts, loading } = useBlogPosts();
  const featured = posts.find((p) => p.featured) || posts[0];
  const list = posts.filter((p) => (cat === "all" ? p.slug !== featured?.slug : p.category === cat));
  const active = BLOG_CATEGORIES.find((c) => c.key === cat);

  return (
    <div className="container-page max-w-5xl pb-16 pt-6">
      <header className="mb-6">
        <p className="text-xs font-extrabold uppercase tracking-widest text-brand-600">The Liduka Blog</p>
        <h1 className="mt-1 text-3xl font-black text-ink-900 sm:text-4xl">News, guides and stories</h1>
        <p className="mt-2 max-w-xl text-ink-500">Updates from the Liduka team, tips for smarter shopping, and stories from the businesses that sell here.</p>
      </header>

      {/* category filters */}
      <div className="-mx-4 mb-2 flex gap-2 overflow-x-auto px-4 pb-2 sm:mx-0 sm:flex-wrap sm:px-0">
        {[{ key: "all", label: "All" }, ...BLOG_CATEGORIES].map((c) => (
          <button key={c.key} onClick={() => setCat(c.key)}
            className={`shrink-0 rounded-full border px-4 py-2 text-sm font-bold ${cat === c.key ? "border-brand-600 bg-brand-600 text-white" : "border-ink-100 bg-white text-ink-900 hover:bg-ink-50"}`}>
            {c.label}
          </button>
        ))}
      </div>
      <p className="mb-6 min-h-5 text-sm text-ink-500">{active ? active.desc : ""}</p>

      {/* featured article */}
      {cat === "all" && featured && (
        <Link href={`/blog/${featured.slug}`} className="group mb-10 grid overflow-hidden rounded-3xl border border-ink-100 bg-white shadow-sm transition hover:shadow-md md:grid-cols-2">
          <div className="aspect-[4/3] overflow-hidden md:aspect-auto md:min-h-72">
            <BlogCover post={featured} big className="transition duration-500 group-hover:scale-105" />
          </div>
          <div className="flex flex-col justify-center p-6 sm:p-8">
            <div className="mb-3 flex items-center gap-2">
              <span className="rounded-full bg-amber-100 px-2.5 py-1 text-[11px] font-extrabold uppercase text-amber-900">Featured</span>
              <CatTag post={featured} />
            </div>
            <h2 className="line-clamp-4 break-words text-2xl font-black leading-tight text-ink-900 sm:text-3xl">{featured.title}</h2>
            <p className="mt-3 line-clamp-4 break-words text-ink-500">{featured.excerpt}</p>
            <p className="mt-4 text-xs font-semibold text-ink-500">{featured.author} · {fmtDate(featured.date)} · {readTime(featured)} min read</p>
            <span className="mt-5 text-sm font-extrabold text-brand-600">Read the article →</span>
          </div>
        </Link>
      )}

      {/* recent / filtered articles */}
      <h2 className="mb-4 text-lg font-extrabold text-ink-900">{cat === "all" ? "Recent articles" : active?.label}</h2>
      {loading ? (
        <p className="py-10 text-center text-ink-500">Loading…</p>
      ) : list.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-ink-100 p-10 text-center text-ink-500">No articles in this category yet. Check back soon.</p>
      ) : (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {list.map((p) => (
            <Link key={p.slug} href={`/blog/${p.slug}`} className="group flex min-w-0 flex-col overflow-hidden rounded-2xl border border-ink-100 bg-white transition hover:shadow-md">
              <div className="aspect-[4/3] overflow-hidden">
                <BlogCover post={p} className="transition duration-500 group-hover:scale-105" />
              </div>
              <div className="flex flex-1 flex-col p-4">
                <div><CatTag post={p} /></div>
                <h3 className="mt-2.5 line-clamp-3 break-words text-[17px] font-extrabold leading-snug text-ink-900">{p.title}</h3>
                <p className="mt-1.5 line-clamp-2 text-sm text-ink-500">{p.excerpt}</p>
                <p className="mt-auto pt-3 text-xs font-semibold text-ink-500">{fmtDate(p.date)} · {readTime(p)} min read</p>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}