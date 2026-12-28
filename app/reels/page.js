// أَعُوذُ بِاللَّهِ مِنَ الشَّيْطَانِ الرَّجِيمِ  (A'udhu billahi minash-shaytanir-rajim)
// بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ  (Bismillahir-Rahmanir-Rahim)

"use client";
// app/reels/page.js — vertical video feed. One video plays at a time, muted until the viewer taps the speaker.
import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useAuth } from "@/context/AuthContext";
import { useSave } from "@/context/SaveContext";
import { useCart } from "@/context/CartContext";
import VariantModal from "@/components/VariantModal";
import TrackImpression from "@/components/TrackImpression";
import { CartIcon } from "@/components/icons";
import { askLogin } from "@/components/LoginPrompt";
import { formatPrice, getExchangeRate } from "@/utils/currency";
import useWebReels from "@/hooks/useWebReels";
import { downloadWatermarked, downloadError } from "@/utils/downloadMedia";

const Icon = ({ d, fill = "none", size = 26 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill={fill} stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={d} /></svg>
);
const HEART = "M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1-1.1a5.5 5.5 0 0 0-7.8 7.8l1 1.1L12 21l7.8-7.5 1-1.1a5.5 5.5 0 0 0 0-7.8z";
const SHARE = "M4 12v7a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-7M16 6l-4-4-4 4M12 2v13";
const FILTER = "M22 3H2l8 9.46V19l4 2v-8.54L22 3z";
const SEARCH = "M21 21l-4.3-4.3M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14z";
const SPEAKER = "M11 5 6 9H2v6h4l5 4V5zM15.5 8.5a5 5 0 0 1 0 7M19 5a10 10 0 0 1 0 14";
const MUTED = "M11 5 6 9H2v6h4l5 4V5zM23 9l-6 6M17 9l6 6";
const DOWNLOAD = "M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M7 10l5 5 5-5M12 15V3";
const CLOSE = "M18 6 6 18M6 6l12 12";

function Reel({ item, index, active, near, muted, display, saved, followed, inCart, onSave, onCart, onFollow, onShare, onDownload, downloading, onTap, paused }) {
  const ref = useRef(null);
  const [failed, setFailed] = useState(false);
  const [blocked, setBlocked] = useState(false);
  const cover = item.images[0];

  // play only the reel that is on screen
  useEffect(() => {
    const v = ref.current;
    if (!v) return;
    v.muted = muted;
    if (active && !paused && !failed) {
      v.play().then(() => setBlocked(false)).catch(() => setBlocked(true));
    } else {
      v.pause();
      if (!active) { try { v.currentTime = 0; } catch {} }
    }
  }, [active, paused, muted, failed]);

  return (
    <section data-index={index} className="relative h-dvh w-full snap-start snap-always overflow-hidden bg-black">
      <TrackImpression id={item.id}>
      <div className="relative mx-auto h-full w-full max-w-[460px] bg-black">
        {near && !failed ? (
          <video
            ref={ref}
            src={item.video}
            poster={cover}
            loop
            playsInline
            muted
            preload={active ? "auto" : "metadata"}
            onError={() => setFailed(true)}
            onClick={onTap}
            className="h-full w-full object-contain"
          />
        ) : cover ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={cover} alt={item.name} className="h-full w-full object-contain" />
        ) : null}

        {failed && <span className="absolute left-1/2 top-24 -translate-x-1/2 rounded-full bg-black/60 px-3 py-1 text-xs font-bold text-white">Video unavailable on this device</span>}
        {active && blocked && !paused && (
          <button onClick={onTap} className="absolute inset-0 grid place-items-center text-5xl text-white/90" aria-label="Play">▶</button>
        )}
        {active && paused && <div className="pointer-events-none absolute inset-0 grid place-items-center text-6xl text-white/80">❚❚</div>}

        {/* bottom shade + info */}
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-1/2 bg-gradient-to-t from-black/80 to-transparent" />
        <div className="absolute inset-x-0 bottom-0 flex items-end gap-3 p-4 pb-6">
          <div className="min-w-0 flex-1 text-white">
            {item.vendorName && (
              <Link href={`/vendors/${item.vendorId}`} className="block truncate text-sm font-extrabold">@{item.vendorName}</Link>
            )}
            <p className="mt-1 line-clamp-2 break-words text-[15px] font-bold leading-snug">{item.name}</p>
            <p className="mt-1 text-lg font-black">{display}</p>
            <Link href={`/products/${item.id}`} className="mt-3 inline-block rounded-full bg-brand-600 px-5 py-2.5 text-sm font-black text-white">View product</Link>
          </div>
          <div className="flex flex-col items-center gap-5 text-white">
            <button onClick={() => onSave(item)} aria-label={saved ? "Remove from saved" : "Save"} className={`grid h-12 w-12 place-items-center rounded-full bg-black/40 backdrop-blur active:scale-90 ${saved ? "text-rose-500" : ""}`}>
              <Icon d={HEART} fill={saved ? "currentColor" : "none"} />
            </button>
            <button onClick={() => onCart(item)} aria-label="Add to cart" className={`grid h-12 w-12 place-items-center rounded-full backdrop-blur active:scale-90 ${inCart ? "bg-brand-600" : "bg-black/40"}`}>
              <CartIcon size={24} />
            </button>
            <button onClick={() => onShare(item)} aria-label="Share" className="grid h-12 w-12 place-items-center rounded-full bg-black/40 backdrop-blur active:scale-90">
              <Icon d={SHARE} size={24} />
            </button>
            <button onClick={() => onDownload(item)} disabled={downloading} aria-label="Download video" className="grid h-12 w-12 place-items-center rounded-full bg-black/40 backdrop-blur active:scale-90 disabled:opacity-60">
              {downloading ? <span className="h-5 w-5 animate-spin rounded-full border-2 border-white/40 border-t-white" /> : <Icon d={DOWNLOAD} size={24} />}
            </button>
            {item.vendorId && (
              <button onClick={() => onFollow(item)} className={`rounded-full px-3 py-2 text-xs font-extrabold backdrop-blur ${followed ? "bg-white/25 text-white" : "bg-white text-ink-900"}`}>
                {followed ? "Plugged" : "Plug"}
              </button>
            )}
          </div>
        </div>
      </div>
      </TrackImpression>
    </section>
  );
}

export default function ReelsPage() {
  const router = useRouter();
  const { user } = useAuth();
  const { isProductSaved, toggleSaveProduct, isVendorSaved, toggleSaveVendor } = useSave();
  const { items: cartItems, addToCart } = useCart();
  const cur = user?.currency || "GHS";
  const { items, loading, loadingMore, error, loadMore, retry } = useWebReels({ countryCode: user?.countryCode, city: user?.city, region: user?.region });

  const [feed, setFeed] = useState("all"); // "all" | "my-plugs" (vendors you plug into)
  const [muted, setMuted] = useState(true);
  const [paused, setPaused] = useState(false);
  const [active, setActive] = useState(0);
  const [rates, setRates] = useState({});
  const [variantFor, setVariantFor] = useState(null);
  const [toast, setToast] = useState("");
  const scroller = useRef(null);
  const [searching, setSearching] = useState(false);
  const [sq, setSq] = useState("");

  // filter (floating button): category and price, prices in the buyer's own currency
  const [filterOpen, setFilterOpen] = useState(false);
  const [cat, setCat] = useState("All");
  const [minP, setMinP] = useState("");
  const [maxP, setMaxP] = useState("");
  const lo = minP === "" ? null : Number(minP);
  const hi = maxP === "" ? null : Number(maxP);
  const filterOn = cat !== "All" || lo !== null || hi !== null;
  const amountOf = (p) => (p.currency === cur ? p.price : rates[`${p.currency}_${cur}`] ? p.price * rates[`${p.currency}_${cur}`] : p.price);
  const categories = useMemo(() => ["All", ...Array.from(new Set(items.map((p) => p.category).filter(Boolean))).sort()], [items]);

  const reels = useMemo(() => {
    let list = feed === "my-plugs" ? items.filter((p) => isVendorSaved(p.vendorId)) : items;
    if (cat !== "All") list = list.filter((p) => p.category === cat);
    if (lo !== null || hi !== null) {
      list = list.filter((p) => { const a = amountOf(p); return (lo === null || a >= lo) && (hi === null || a <= hi); });
    }
    return list;
  }, [items, feed, isVendorSaved, cat, lo, hi, rates, cur]); // eslint-disable-line
  const clearFilters = () => { setCat("All"); setMinP(""); setMaxP(""); };

  // the filter button can be dragged anywhere; a tap (no drag) opens the panel
  const [pos, setPos] = useState(null);
  const drag = useRef(null);
  useEffect(() => {
    let p = null;
    try { p = JSON.parse(localStorage.getItem("liduka:reelsFilterPos")); } catch {}
    const w = window.innerWidth, h = window.innerHeight;
    setPos(p && p.x >= 0 && p.x <= w - 48 && p.y >= 0 && p.y <= h - 48 ? p : { x: w - 64, y: Math.round(h * 0.4) });
  }, []);
  const onDragStart = (e) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = { sx: e.clientX, sy: e.clientY, ox: pos.x, oy: pos.y, moved: false };
  };
  const onDragMove = (e) => {
    const d = drag.current;
    if (!d) return;
    const dx = e.clientX - d.sx, dy = e.clientY - d.sy;
    if (!d.moved && Math.hypot(dx, dy) < 6) return;
    d.moved = true;
    setPos({
      x: Math.min(Math.max(d.ox + dx, 8), window.innerWidth - 56),
      y: Math.min(Math.max(d.oy + dy, 70), window.innerHeight - 64),
    });
  };
  const onDragEnd = () => {
    const d = drag.current;
    drag.current = null;
    if (!d) return;
    if (d.moved) { try { localStorage.setItem("liduka:reelsFilterPos", JSON.stringify(pos)); } catch {} }
    else setFilterOpen(true);
  };

  // prices in the buyer's own currency
  useEffect(() => {
    const bases = [...new Set(items.map((p) => p.currency))].filter((b) => b !== cur && !(`${b}_${cur}` in rates));
    if (!bases.length) return;
    let off = false;
    Promise.all(bases.map(async (b) => [`${b}_${cur}`, await getExchangeRate(b, cur)])).then((pairs) => { if (!off) setRates((r) => ({ ...r, ...Object.fromEntries(pairs) })); });
    return () => { off = true; };
  }, [items, cur]); // eslint-disable-line
  const priceOf = (p) => {
    const rate = p.currency === cur ? 1 : rates[`${p.currency}_${cur}`];
    return rate ? formatPrice(p.price * rate, cur) : formatPrice(p.price, p.currency);
  };

  // search: only products that have a video (every reel item does), by name, category or vendor
  const sresults = useMemo(() => {
    const t = sq.trim().toLowerCase();
    if (!t) return [];
    return items.filter((p) => [p.name, p.category, p.vendorName].filter(Boolean).some((f) => String(f).toLowerCase().includes(t)));
  }, [items, sq]);

  const openResult = (p) => {
    const idx = items.findIndex((x) => x.id === p.id);
    setSearching(false);
    setFeed("all");
    setTimeout(() => {
      const el = scroller.current;
      if (el && idx >= 0) { el.scrollTo({ top: idx * el.clientHeight }); setActive(idx); setPaused(false); }
    }, 60);
  };

  // which reel is on screen
  useEffect(() => {
    const root = scroller.current;
    if (!root) return;
    const io = new IntersectionObserver(
      (entries) => entries.forEach((e) => { if (e.isIntersecting) { setActive(Number(e.target.dataset.index)); setPaused(false); } }),
      { root, threshold: 0.7 }
    );
    root.querySelectorAll("section[data-index]").forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, [reels.length, feed, loading, cat, lo, hi]);

  useEffect(() => { if (reels.length && active >= reels.length - 3) loadMore(); }, [active, reels.length]); // eslint-disable-line
  useEffect(() => { setActive(0); scroller.current?.scrollTo({ top: 0 }); }, [feed, cat, lo, hi]);

  // lock the page behind the feed so only the reels scroll
  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = prev; };
  }, []);

  const say = (m) => { setToast(m); setTimeout(() => setToast(""), 2200); };
  const addNow = (product, qty, variant) => {
    const r = addToCart(product, qty, variant);
    if (r.ok) say("Added to cart");
    else if (r.reason === "login") askLogin("add items to your cart");
    else say(r.message || "Could not add to cart");
  };
  const onCart = (p) => {
    if (!user) return askLogin("add items to your cart");
    if (p.variants.length > 0) setVariantFor({ ...p, displayAmount: amountOf(p), displayCurrency: p.currency === cur || rates[`${p.currency}_${cur}`] ? cur : p.currency });
    else addNow(p, 1, null);
  };
  const onSave = (p) => (user ? toggleSaveProduct(p.id) : askLogin("save products"));
  const onShare = async (p) => {
    const url = `${window.location.origin}/products/${p.id}`;
    const data = { title: p.name, text: `${p.name} on liduka`, url };
    try {
      if (navigator.share) { await navigator.share(data); return; }
      await navigator.clipboard.writeText(url);
      say("Link copied");
    } catch (e) {
      if (e?.name === "AbortError") return; // person closed the share sheet
      try { await navigator.clipboard.writeText(url); say("Link copied"); } catch { say("Could not share"); }
    }
  };
  const [dlId, setDlId] = useState(""); // reel being prepared for download
  const onDownload = async (p) => {
    if (dlId) return;
    if (!user) return askLogin("download videos");
    setDlId(p.id);
    say("Preparing your download…");
    try { await downloadWatermarked(p.id, p.video); say("Download started"); }
    catch (e) { console.log("Download error:", e?.code, e?.message); say(downloadError(e)); }
    finally { setDlId(""); }
  };
  const onFollow = (p) => (user ? toggleSaveVendor(p.vendorId) : askLogin("plug into vendors"));

  let body;
  const msg = (title, sub, action) => (
    <div className="grid h-full place-items-center p-8 text-center text-white">
      <div>
        <p className="text-5xl">🎬</p>
        <p className="mt-3 text-lg font-extrabold">{title}</p>
        {sub && <p className="mt-1.5 text-sm text-white/60">{sub}</p>}
        {action}
      </div>
    </div>
  );
  if (loading) body = <div className="grid h-full place-items-center"><span className="h-9 w-9 animate-spin rounded-full border-4 border-white/30 border-t-white" /></div>;
  else if (error && reels.length === 0) body = msg("Couldn't load reels", "", <button onClick={retry} className="mt-4 rounded-full bg-brand-600 px-6 py-3 font-black">Try again</button>);
  else if (reels.length === 0 && filterOn) body = msg("No reels match your filters", "Try another category or a wider price range.", <button onClick={clearFilters} className="mt-4 rounded-full bg-brand-600 px-6 py-3 font-black">Clear filters</button>);
  else if (reels.length === 0) body = feed === "my-plugs"
    ? msg("No reels from your plugs yet", "Plug into vendors to see their videos here.", <button onClick={() => setFeed("all")} className="mt-4 rounded-full bg-brand-600 px-6 py-3 font-black">Browse all</button>)
    : msg("No reels available", "Products with videos will appear here.");
  else body = (
    <div ref={scroller} className="h-dvh snap-y snap-mandatory overflow-y-scroll overscroll-contain" style={{ scrollbarWidth: "none" }}>
      {reels.map((p, i) => (
        <Reel key={p.id} item={p} index={i} active={i === active} near={Math.abs(i - active) <= 1}
          muted={muted} paused={paused || searching || filterOpen} display={priceOf(p)}
          saved={isProductSaved(p.id)} followed={isVendorSaved(p.vendorId)} inCart={(cartItems || []).some((c) => c.id === p.id)}
          onSave={onSave} onCart={onCart} onFollow={onFollow} onShare={onShare} onDownload={onDownload} downloading={dlId === p.id} onTap={() => setPaused((v) => !v)} />
      ))}
      {loadingMore && <div className="grid h-16 place-items-center"><span className="h-6 w-6 animate-spin rounded-full border-2 border-white/30 border-t-white" /></div>}
    </div>
  );

  return (
    <div className="fixed inset-0 z-[45] bg-black">
      {body}
      {toast && <div className="pointer-events-none absolute inset-x-0 top-20 z-20 mx-auto w-fit max-w-[80%] rounded-full bg-white px-4 py-2 text-center text-sm font-bold text-ink-900 shadow-lg">{toast}</div>}
      <VariantModal isOpen={!!variantFor} product={variantFor} onClose={() => setVariantFor(null)} onConfirm={addNow} />
      <div className="pointer-events-none absolute inset-x-0 top-0 z-10 flex items-center justify-between px-3 pt-[max(env(safe-area-inset-top),12px)]">
        <button onClick={() => (window.history.length > 1 ? router.back() : router.push("/"))} aria-label="Close reels" className="pointer-events-auto grid h-10 w-10 place-items-center rounded-full bg-black/40 text-white backdrop-blur"><Icon d={CLOSE} size={22} /></button>
        <div className="pointer-events-auto flex gap-5 text-white">
          {[["my-plugs", "My Plugs"], ["all", "All"]].map(([k, label]) => (
            <button key={k} onClick={() => setFeed(k)} className={`border-b-2 px-1 pb-1 text-base font-extrabold ${feed === k ? "border-white" : "border-transparent opacity-60"}`}>{label}</button>
          ))}
        </div>
        <div className="pointer-events-auto flex items-center gap-3">
          <button onClick={() => setSearching(true)} aria-label="Search videos" className="grid h-10 w-10 place-items-center rounded-full bg-black/40 text-white backdrop-blur"><Icon d={SEARCH} size={20} /></button>
          <button onClick={() => setMuted((m) => !m)} aria-label={muted ? "Turn sound on" : "Turn sound off"} className="grid h-10 w-10 place-items-center rounded-full bg-black/40 text-white backdrop-blur"><Icon d={muted ? MUTED : SPEAKER} size={22} /></button>
        </div>
      </div>

      {/* floating filter button: drag it anywhere, tap to open */}
      {pos && !searching && !filterOpen && (
        <button
          onPointerDown={onDragStart}
          onPointerMove={onDragMove}
          onPointerUp={onDragEnd}
          onPointerCancel={() => { drag.current = null; }}
          aria-label="Filter reels"
          style={{ left: pos.x, top: pos.y, touchAction: "none" }}
          className="fixed z-20 grid h-12 w-12 cursor-grab select-none place-items-center rounded-full bg-brand-600 text-white shadow-lg active:cursor-grabbing"
        >
          <Icon d={FILTER} size={22} />
          {filterOn && <span className="absolute right-0.5 top-0.5 h-3 w-3 rounded-full border-2 border-white bg-rose-500" />}
        </button>
      )}

      {filterOpen && (
        <div className="absolute inset-0 z-40 flex items-end bg-black/60" onClick={() => setFilterOpen(false)}>
          <div className="mx-auto w-full max-w-[460px] rounded-t-3xl bg-white p-5 text-ink-900" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-extrabold">Filter reels</h2>
              <button onClick={() => setFilterOpen(false)} aria-label="Close filter" className="grid h-9 w-9 place-items-center rounded-full bg-ink-100"><Icon d={CLOSE} size={18} /></button>
            </div>

            <p className="mt-4 text-sm font-bold text-ink-500">Category</p>
            <div className="mt-2 flex max-h-40 flex-wrap gap-2 overflow-y-auto">
              {categories.map((c) => (
                <button key={c} onClick={() => setCat(c)} className={`rounded-full border px-3.5 py-1.5 text-sm font-bold ${cat === c ? "border-brand-600 bg-brand-600 text-white" : "border-ink-200 bg-white text-ink-700"}`}>{c}</button>
              ))}
            </div>

            <p className="mt-4 text-sm font-bold text-ink-500">Price ({cur})</p>
            <div className="mt-2 flex items-center gap-2">
              <input type="number" inputMode="decimal" min="0" value={minP} onChange={(e) => setMinP(e.target.value)} placeholder="Min" className="input h-10 min-w-0 flex-1" />
              <span className="text-ink-400">to</span>
              <input type="number" inputMode="decimal" min="0" value={maxP} onChange={(e) => setMaxP(e.target.value)} placeholder="Max" className="input h-10 min-w-0 flex-1" />
            </div>

            <div className="mt-5 flex gap-3">
              <button onClick={clearFilters} disabled={!filterOn} className="btn btn-ghost flex-1 disabled:opacity-40">Clear</button>
              <button onClick={() => setFilterOpen(false)} className="btn btn-primary flex-1">Show reels</button>
            </div>
          </div>
        </div>
      )}

      {searching && (
        <div className="absolute inset-0 z-30 flex flex-col bg-black text-white">
          <div className="mx-auto flex w-full max-w-[460px] items-center gap-2 px-3 pb-3 pt-[max(env(safe-area-inset-top),12px)]">
            <button onClick={() => setSearching(false)} aria-label="Close search" className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-white/10"><Icon d={CLOSE} size={20} /></button>
            <input
              autoFocus
              value={sq}
              onChange={(e) => setSq(e.target.value)}
              placeholder="Search videos by item or vendor"
              className="h-10 min-w-0 flex-1 rounded-full bg-white/10 px-4 text-sm font-semibold text-white placeholder-white/50 outline-none"
            />
          </div>
          <div className="mx-auto w-full max-w-[460px] flex-1 overflow-y-auto px-3 pb-6">
            {!sq.trim() ? (
              <p className="py-20 text-center text-sm text-white/60">Search for items and vendors that have videos.</p>
            ) : sresults.length === 0 ? (
              <p className="py-20 text-center text-sm text-white/60">No videos found for "{sq.trim()}".</p>
            ) : (
              <>
                <p className="mb-2 text-xs font-bold text-white/50">{sresults.length} video{sresults.length === 1 ? "" : "s"}</p>
                <div className="space-y-2">
                  {sresults.map((p) => (
                    <button key={p.id} onClick={() => openResult(p)} className="flex w-full items-center gap-3 rounded-2xl bg-white/10 p-2 text-left active:bg-white/20">
                      <span className="relative h-16 w-16 shrink-0 overflow-hidden rounded-xl bg-white/10">
                        {p.images?.[0] && (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={p.images[0]} alt="" className="h-full w-full object-cover" />
                        )}
                        <span className="absolute bottom-1 right-1 grid h-5 w-5 place-items-center rounded-full bg-black/60 text-[9px]">▶</span>
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-bold">{p.name}</span>
                        {p.vendorName && <span className="block truncate text-xs text-white/60">@{p.vendorName}</span>}
                        <span className="block text-sm font-black">{priceOf(p)}</span>
                      </span>
                    </button>
                  ))}
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}