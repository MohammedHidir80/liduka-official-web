"use client";
// app/blog/[slug]/page.js — one article with share buttons and related posts.
import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import BlogCover from "@/components/BlogCover";
import { catOf, fmtDate, readTime } from "@/data/blog";
import { useBlogPosts } from "@/hooks/useBlog";

function ShareBar({ title, slug }) {
  const [url, setUrl] = useState(`https://liduka.com/blog/${slug}`);
  const [copied, setCopied] = useState(false);
  useEffect(() => { setUrl(`${window.location.origin}/blog/${slug}`); }, [slug]);
  const u = encodeURIComponent(url), t = encodeURIComponent(title);
  const links = [
    { name: "Facebook", icon: "/icons/facebook.png", href: `https://www.facebook.com/sharer/sharer.php?u=${u}` },
    { name: "X", icon: "/icons/x.png", href: `https://twitter.com/intent/tweet?url=${u}&text=${t}` },
    { name: "WhatsApp", icon: "/icons/whatsapp.jpg", href: `https://wa.me/?text=${t}%20${u}` },
  ];
  const copy = async () => {
    try { await navigator.clipboard.writeText(url); setCopied(true); setTimeout(() => setCopied(false), 1800); } catch { window.prompt("Copy this link", url); }
  };
  const btn = "flex items-center gap-2 rounded-full border border-ink-100 bg-white px-3.5 py-2 text-xs font-extrabold text-ink-900 hover:bg-ink-50";
  return (
    <div className="flex flex-wrap items-center gap-2">
      <span className="mr-1 text-xs font-extrabold uppercase tracking-wide text-ink-500">Share</span>
      {links.map((l) => (
        <a key={l.name} href={l.href} target="_blank" rel="noopener noreferrer" className={btn} aria-label={`Share on ${l.name}`}>
          {l.icon ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={l.icon} alt="" className="h-4 w-4 object-contain" onError={(e) => { e.currentTarget.style.display = "none"; }} />
          ) : <span>{l.emoji}</span>}
          {l.name}
        </a>
      ))}
      <button onClick={copy} className={btn}>{copied ? "✓ Copied" : "🔗 Copy link"}</button>
    </div>
  );
}

export default function ArticlePage() {
  const { slug } = useParams();
  const { posts, loading } = useBlogPosts();
  const post = posts.find((p) => p.slug === slug);

  if (loading) return <p className="py-24 text-center text-ink-500">Loading…</p>;
  if (!post) {
    return (
      <div className="container-page max-w-2xl py-20 text-center">
        <p className="text-5xl">📰</p>
        <h1 className="mt-3 text-2xl font-black text-ink-900">Article not found</h1>
        <Link href="/blog" className="mt-4 inline-block font-extrabold text-brand-600">← Back to the blog</Link>
      </div>
    );
  }
  const c = catOf(post.category);
  const related = posts.filter((p) => p.slug !== post.slug && p.category === post.category)
    .concat(posts.filter((p) => p.slug !== post.slug && p.category !== post.category)).slice(0, 3);

  return (
    <article className="container-page max-w-3xl overflow-x-hidden pb-16 pt-6 [overflow-wrap:anywhere]">
      <Link href="/blog" className="text-sm font-bold text-brand-600">← All articles</Link>
      <div className="mt-4 flex items-center gap-2">
        <span className="rounded-full bg-brand-50 px-2.5 py-1 text-[11px] font-extrabold uppercase tracking-wide text-brand-600">{c.label}</span>
      </div>
      <h1 className="mt-3 break-words text-3xl font-black leading-tight text-ink-900 sm:text-4xl">{post.title}</h1>
      <p className="mt-3 break-words text-lg text-ink-500">{post.excerpt}</p>
      <p className="mt-4 text-sm font-semibold text-ink-500">By {post.author} · {fmtDate(post.date)} · {readTime(post)} min read</p>

      <div className="my-6 aspect-[16/9] overflow-hidden rounded-3xl"><BlogCover post={post} big /></div>
      <div className="mb-8"><ShareBar title={post.title} slug={post.slug} /></div>

      <div className="min-w-0 space-y-4 break-words text-[17px] leading-relaxed text-ink-900">
        {post.body.map((b, i) =>
          b.type === "h2" ? <h2 key={i} className="pt-4 text-2xl font-black">{b.text}</h2>
          : b.type === "quote" ? <blockquote key={i} className="rounded-r-xl border-l-4 border-brand-600 bg-brand-50 px-5 py-4 text-lg font-bold italic">{b.text}</blockquote>
          : b.type === "list" ? <ul key={i} className="list-disc space-y-1.5 pl-6 marker:text-brand-600">{b.items.map((it, j) => <li key={j}>{it}</li>)}</ul>
          : b.type === "image" ? (b.url ? <figure key={i} className="my-2"><img src={b.url} alt={b.caption || ""} className="max-h-[520px] w-full rounded-2xl object-cover" loading="lazy" />{b.caption && <figcaption className="mt-2 text-center text-sm text-ink-500">{b.caption}</figcaption>}</figure> : null)
          : <p key={i} className="whitespace-pre-line">{b.text}</p>
        )}
      </div>

      <div className="mt-10 border-t border-ink-100 pt-6"><ShareBar title={post.title} slug={post.slug} /></div>

      <h2 className="mb-4 mt-12 text-lg font-extrabold text-ink-900">Keep reading</h2>
      <div className="grid gap-4 sm:grid-cols-3">
        {related.map((p) => (
          <Link key={p.slug} href={`/blog/${p.slug}`} className="group min-w-0 overflow-hidden rounded-2xl border border-ink-100 bg-white hover:shadow-md">
            <div className="aspect-[4/3] overflow-hidden"><BlogCover post={p} className="transition duration-500 group-hover:scale-105" /></div>
            <div className="p-3">
              <p className="text-[11px] font-extrabold uppercase text-brand-600">{catOf(p.category).label}</p>
              <p className="mt-1 line-clamp-3 break-words text-sm font-extrabold leading-snug text-ink-900">{p.title}</p>
              <p className="mt-1.5 text-xs text-ink-500">{fmtDate(p.date)}</p>
            </div>
          </Link>
        ))}
      </div>
    </article>
  );
}