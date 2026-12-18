// components/BlogCover.js — article thumbnail: the uploaded cover, or a coloured gradient with the category icon.
import { catOf } from "@/data/blog";

export default function BlogCover({ post, className = "", big = false }) {
  const c = catOf(post.category);
  if (post.cover) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={post.cover} alt={post.title} className={`h-full w-full object-cover ${className}`} />;
  }
  return (
    <div className={`relative grid h-full w-full place-items-center overflow-hidden ${className}`}
      style={{ background: `linear-gradient(135deg, ${c.from}, ${c.to})` }}>
      <span className="absolute -right-6 -top-6 h-32 w-32 rounded-full bg-white/10" />
      <span className="absolute -bottom-10 -left-8 h-40 w-40 rounded-full bg-white/10" />
      <span className={`relative drop-shadow ${big ? "text-7xl" : "text-5xl"}`}>{c.icon}</span>
    </div>
  );
}