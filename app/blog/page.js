// أَعُوذُ بِاللَّهِ مِنَ الشَّيْطَانِ الرَّجِيمِ  (A'udhu billahi minash-shaytanir-rajim)
// بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ  (Bismillahir-Rahmanir-Rahim)


"use client";
// app/blog/page.js — blog home: hero, featured article, category filters, search, article grid.
import { useMemo, useState } from "react";
import Link from "next/link";
import BlogCover from "@/components/BlogCover";
import { BLOG_CATEGORIES, catOf, fmtDate, readTime } from "@/data/blog";
import { useBlogPosts } from "@/hooks/useBlog";

const BLUE = "#1877F2"; // the "ka" in the liduka logo
const PAGE = 9;

const Wordmark = ({ className = "" }) => (
  <span className={`font-black italic tracking-tight ${className}`}>lidu<span style={{ color: BLUE }}>ka</span></span>
);

const Avatar = ({ name }) => (
  <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-ink-900 text-[11px] font-black text-white">
    {String(name || "L").trim().charAt(0).toUpperCase()}
  </span>
);

export default function BlogPage() {
  const [cat, setCat] = useState("all");
  const [q, setQ] = useState("");
  const [shown, setShown] = useState(PAGE);
  const { posts, loading } = useBlogPosts();

  const featured = posts.find((p) => p.featured) || posts[0];
  const term = q.trim().toLowerCase();
  const filtering = cat !== "all" || !!term;
  const list = useMemo(
    () => posts.filter((p) =>
      (cat === "all" ? true : p.category === cat) &&
      (filtering ? true : p.slug !== featured?.slug) &&
      (!term || `${p.title} ${p.excerpt}`.toLowerCase().includes(term))),
    [posts, cat, term, featured, filtering]
  );
  const counts = useMemo(() => Object.fromEntries(BLOG_CATEGORIES.map((c) => [c.key, posts.filter((p) => p.category === c.key).length])), [posts]);
  const active = BLOG_CATEGORIES.find((c) => c.key === cat);

  return (
    <div className="container-page max-w-6xl pb-20 pt-4">
      {/* hero */}
      <header className="relative overflow-hidden rounded-[28px] bg-ink-900 px-6 py-10 text-white sm:px-12 sm:py-14">
        <span className="pointer-events-none absolute -right-20 -top-24 h-72 w-72 rounded-full opacity-30 blur-3xl" style={{ background: BLUE }} />
        <span className="pointer-events-none absolute -bottom-28 left-1/3 h-64 w-64 rounded-full bg-white/5 blur-2xl" />
        <p className="relative inline-flex items-center gap-2 rounded-full bg-white/10 px-3.5 py-1.5 text-sm backdrop-blur">
          <Wordmark className="text-base text-white" /> <span className="font-bold text-white/70">Blog</span>
        </p>
        <h1 className="relative mt-5 max-w-2xl text-4xl font-black leading-[1.05] tracking-tight sm:text-6xl">
          News, guides <br className="hidden sm:block" />and <span style={{ color: BLUE }}>stories</span>.
        </h1>
        <p className="relative mt-4 max-w-xl text-base text-white/70 sm:text-lg">
          Updates from the team, tips for safer, smarter shopping, and the stories of the businesses that sell on Liduka.
        </p>
      </header>

      {/* filters + search */}
      <div className="mt-6 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:px-0">
          {[{ key: "all", label: "All" }, ...BLOG_CATEGORIES].map((c) => {
            const on = cat === c.key;
            return (
              <button key={c.key} onClick={() => { setCat(c.key); setShown(PAGE); }}
                className={`flex shrink-0 items-center gap-2 rounded-full border px-4 py-2 text-sm font-bold transition ${on ? "border-ink-900 bg-ink-900 text-white" : "border-ink-100 bg-white text-ink-900 hover:border-ink-300"}`}>
                {c.label}
                {c.key !== "all" && counts[c.key] > 0 && (
                  <span className={`rounded-full px-1.5 text-[11px] ${on ? "bg-white/20" : "bg-ink-100 text-ink-500"}`}>{counts[c.key]}</span>
                )}
              </button>
            );
          })}
        </div>
        <input
          value={q}
          onChange={(e) => { setQ(e.target.value); setShown(PAGE); }}
          placeholder="Search articles…"
          aria-label="Search articles"
          className="w-full rounded-full border border-ink-100 bg-white px-5 py-2.5 text-sm outline-none focus:border-[#1877F2] focus:ring-4 focus:ring-[#1877F2]/10 lg:w-72"
        />
      </div>
      {active && <p className="mt-3 text-sm text-ink-500">{active.desc}</p>}

      {/* featured article */}
      {!filtering && featured && (
        <Link href={`/blog/${featured.slug}`} className="group relative mt-6 block overflow-hidden rounded-[28px] bg-ink-900">
          <div className="aspect-[4/5] sm:aspect-[16/8]">
            <BlogCover post={featured} big className="transition duration-700 group-hover:scale-105" />
          </div>
          <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/30 to-transparent" />
          <div className="absolute inset-x-0 bottom-0 p-6 sm:p-10">
            <div className="mb-3 flex flex-wrap items-center gap-2">
              <span className="rounded-full px-3 py-1 text-[11px] font-black uppercase tracking-wide text-white" style={{ background: BLUE }}>Featured</span>
              <span className="rounded-full bg-white/20 px-3 py-1 text-[11px] font-bold uppercase tracking-wide text-white backdrop-blur">{catOf(featured.category).label}</span>
            </div>
            <h2 className="line-clamp-3 max-w-3xl break-words text-2xl font-black leading-tight text-white sm:text-4xl">{featured.title}</h2>
            <p className="mt-2 line-clamp-2 max-w-2xl break-words text-sm text-white/75 sm:text-base">{featured.excerpt}</p>
            <p className="mt-4 text-xs font-semibold text-white/70">{featured.author} · {fmtDate(featured.date)} · {readTime(featured)} min read</p>
          </div>
        </Link>
      )}

      {/* articles */}
      <div className="mb-5 mt-10 flex items-end justify-between">
        <h2 className="text-2xl font-black tracking-tight text-ink-900">
          {term ? `Results for “${q.trim()}”` : cat === "all" ? "Recent articles" : active?.label}
        </h2>
        <span className="text-sm font-semibold text-ink-400">{list.length} article{list.length === 1 ? "" : "s"}</span>
      </div>

      {loading ? (
        <p className="py-10 text-center text-ink-500">Loading…</p>
      ) : list.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-ink-200 p-12 text-center">
          <p className="text-lg font-extrabold text-ink-900">Nothing here yet</p>
          <p className="mt-1 text-ink-500">{term ? "Try a different search." : "Check back soon."}</p>
        </div>
      ) : (
        <>
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {list.slice(0, shown).map((p) => (
              <Link key={p.slug} href={`/blog/${p.slug}`} className="group flex min-w-0 flex-col overflow-hidden rounded-3xl border border-ink-100 bg-white transition duration-300 hover:-translate-y-1 hover:shadow-xl">
                <div className="aspect-[16/10] overflow-hidden">
                  <BlogCover post={p} className="transition duration-500 group-hover:scale-105" />
                </div>
                <div className="flex flex-1 flex-col p-5">
                  <p className="text-[11px] font-black uppercase tracking-widest" style={{ color: BLUE }}>{catOf(p.category).label}</p>
                  <h3 className="mt-2 line-clamp-3 break-words text-lg font-extrabold leading-snug text-ink-900">{p.title}</h3>
                  <p className="mt-2 line-clamp-2 break-words text-sm text-ink-500">{p.excerpt}</p>
                  <div className="mt-auto flex items-center gap-2.5 pt-5">
                    <Avatar name={p.author} />
                    <div className="min-w-0 text-xs">
                      <p className="truncate font-bold text-ink-900">{p.author}</p>
                      <p className="text-ink-400">{fmtDate(p.date)} · {readTime(p)} min read</p>
                    </div>
                  </div>
                </div>
              </Link>
            ))}
          </div>
          {list.length > shown && (
            <div className="mt-8 flex justify-center">
              <button onClick={() => setShown((n) => n + PAGE)} className="rounded-full border-2 border-ink-900 px-8 py-3 text-sm font-black text-ink-900 transition hover:bg-ink-900 hover:text-white">
                Load more articles
              </button>
            </div>
          )}
        </>
      )}

      {/* call to action */}
      <section className="relative mt-16 overflow-hidden rounded-[28px] px-6 py-10 text-white sm:px-12 sm:py-12" style={{ background: BLUE }}>
        <span className="pointer-events-none absolute -right-16 -top-20 h-64 w-64 rounded-full bg-white/15" />
        <span className="pointer-events-none absolute -bottom-24 right-1/4 h-56 w-56 rounded-full bg-black/10" />
        <h2 className="relative max-w-lg text-3xl font-black leading-tight sm:text-4xl">Buy and sell across Africa on <span className="italic">lidu<span className="text-ink-900">ka</span></span>.</h2>
        <p className="relative mt-3 max-w-md text-white/85">Shop from trusted vendors, or open your own store and reach buyers in Ghana, Nigeria, Kenya and South Africa.</p>
        <div className="relative mt-6 flex flex-wrap gap-3">
          <Link href="/" className="rounded-full bg-white px-6 py-3 text-sm font-black text-ink-900 transition hover:scale-105">Start shopping</Link>
          <Link href="/vendor/login" className="rounded-full bg-ink-900 px-6 py-3 text-sm font-black text-white transition hover:scale-105">Become a vendor</Link>
        </div>
      </section>
    </div>
  );
}