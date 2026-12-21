// أَعُوذُ بِاللَّهِ مِنَ الشَّيْطَانِ الرَّجِيمِ  (A'udhu billahi minash-shaytanir-rajim)
// بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ  (Bismillahir-Rahmanir-Rahim)

// components/BlogCover.js — article thumbnail: the uploaded cover, or a branded gradient with the liduka wordmark.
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
      <span className="absolute -right-10 -top-10 h-44 w-44 rounded-full bg-white/10" />
      <span className="absolute -bottom-14 -left-10 h-52 w-52 rounded-full bg-white/10" />
      <span className={`relative select-none font-black italic tracking-tight text-white/90 drop-shadow ${big ? "text-6xl sm:text-7xl" : "text-4xl"}`}>
        lidu<span className="text-[#9cc8ff]">ka</span>
      </span>
    </div>
  );
}