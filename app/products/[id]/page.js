// أَعُوذُ بِاللَّهِ مِنَ الشَّيْطَانِ الرَّجِيمِ  (A'udhu billahi minash-shaytanir-rajim)
// بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ  (Bismillahir-Rahmanir-Rahim)

"use client";

import { useState, useEffect, useRef } from "react";
import { useRouter, useParams } from "next/navigation";
import { doc, getDoc } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { useAuth } from "@/context/AuthContext";
import { useCart } from "@/context/CartContext";
import { useSave } from "@/context/SaveContext";
import useProduct from "@/hooks/useProduct";
import useProductReviews from "@/hooks/useProductReviews";
import useVariantPicker from "@/hooks/useVariantPicker";
import { titleCase, normRegion } from "@/utils/location";
import { formatPrice } from "@/utils/currency";
import { wholesaleOf } from "@/utils/wholesale";
import ReviewSection from "@/components/ReviewSection";
import ReportButton from "@/components/ReportButton";
import PromoBanner from "@/components/PromoBanner";
import MoreFromVendor from "@/components/MoreFromVendor";
import VerifiedBadge from "@/components/VerifiedBadge";
import { askLogin } from "@/components/LoginPrompt";
import { trackView } from "@/lib/productStats";
import { downloadWatermarked, downloadError } from "@/utils/downloadMedia";
import {
  StarIcon, StarFilledIcon, HeartIcon, MapPinIcon, ChevronLeftIcon, CheckIcon,
} from "@/components/icons";

export default function ProductDetailPage() {
  const router = useRouter();
  const { id } = useParams();
  const { user } = useAuth();

  const reviewsState = useProductReviews(id, user?.uid);
  const { product, vendor, loading, notFound } = useProduct(id, {
    currency: user?.currency || "GHS",
    rating: reviewsState.average,
    reviews: reviewsState.count,
  });

  if (loading) {
    return (
      <div className="container-page py-8">
        <div className="grid gap-8 md:grid-cols-2">
          <div className="aspect-square animate-pulse rounded-2xl bg-ink-100" />
          <div className="space-y-4">
            <div className="h-6 w-1/3 animate-pulse rounded bg-ink-100" />
            <div className="h-8 w-3/4 animate-pulse rounded bg-ink-100" />
            <div className="h-10 w-1/2 animate-pulse rounded bg-ink-100" />
          </div>
        </div>
      </div>
    );
  }

  if (notFound || !product) {
    return (
      <div className="container-page py-20 text-center">
        <h1 className="text-xl font-bold text-ink-900">Product not found</h1>
        <button onClick={() => router.back()} className="btn-primary mt-4">Go Back</button>
      </div>
    );
  }

  // key = product id, so variant and quantity state reset when the product changes
  return <ProductView key={product.id} product={product} vendor={vendor} reviewsState={reviewsState} />;
}

function ProductView({ product, vendor, reviewsState }) {
  const router = useRouter();
  const { user } = useAuth();
  useEffect(() => { trackView(user?.uid, product.id); }, [product.id, user?.uid]); // counts one view per person per day (signed-in only)
  const { addToCart } = useCart();
  const { isProductSaved, toggleSaveProduct } = useSave();

  const {
    colors, sizes, selectedColor, selectedSize, selectedVariant, selectColor, selectSize,
  } = useVariantPicker(product.variants, product.totalStock);

  const [qty, setQty] = useState(1);
  const [activeImageIdx, setActiveImageIdx] = useState(0);
  const [showLightbox, setShowLightbox] = useState(false);
  const [showToast, setShowToast] = useState(false);
  const [error, setError] = useState("");
  const [flash, setFlash] = useState(false);
  const [shareMsg, setShareMsg] = useState(""); // small toast after copying the link
  const optionsRef = useRef(null);
  const thumbsRef = useRef(null);
  const touchX = useRef(null);
  const [dlBusy, setDlBusy] = useState(""); // which photo is being prepared ("" = none)
  const [dlPct, setDlPct] = useState(0);

  // Download a photo with the liduka watermark + the vendor's @username (videos are downloaded from Reels only)
  const download = async (url, key) => {
    if (!url || dlBusy) return;
    if (!user) return askLogin("download photos");
    setDlBusy(key); setDlPct(0);
    setShareMsg("Preparing your download…");
    try {
      await downloadWatermarked(product.id, url, setDlPct);
      setShareMsg("Download started");
    } catch (e) {
      console.log("Download error:", e?.code, e?.message);
      setShareMsg(downloadError(e));
    } finally {
      setDlBusy("");
      setTimeout(() => setShareMsg(""), 2500);
    }
  };

  // Verified tick: read straight from the vendor's profile, so it shows even if the product hook doesn't pass it on
  const [verified, setVerified] = useState(!!vendor?.verified);
  useEffect(() => {
    const vid = vendor?.id || product.vendorId;
    if (!vid) return;
    let off = false;
    getDoc(doc(db, "users", vid))
      .then((s) => { if (!off) setVerified(!!s.data()?.verified); })
      .catch(() => {});
    return () => { off = true; };
  }, [vendor?.id, product.vendorId]);

  const isSaved = isProductSaved(product.id);
  const images = product.images || [];
  const total = images.length;

  // gallery: previous / next (wraps around), swipe on touch screens, arrow keys in the full-screen view
  const goTo = (i) => { if (total > 0) setActiveImageIdx(((i % total) + total) % total); };
  const prevImg = () => goTo(activeImageIdx - 1);
  const nextImg = () => goTo(activeImageIdx + 1);
  const onTouchStart = (e) => { touchX.current = e.touches[0].clientX; };
  const onTouchEnd = (e) => {
    if (touchX.current == null) return;
    const dx = e.changedTouches[0].clientX - touchX.current;
    touchX.current = null;
    if (total > 1 && Math.abs(dx) > 40) (dx < 0 ? nextImg : prevImg)();
  };
  // keep the chosen thumbnail in view when there are many photos
  useEffect(() => {
    const el = thumbsRef.current?.children?.[activeImageIdx];
    el?.scrollIntoView?.({ behavior: "smooth", inline: "center", block: "nearest" });
  }, [activeImageIdx]);
  useEffect(() => {
    if (!showLightbox) return;
    const onKey = (e) => {
      if (e.key === "Escape") setShowLightbox(false);
      else if (e.key === "ArrowLeft") setActiveImageIdx((i) => (i - 1 + total) % total);
      else if (e.key === "ArrowRight") setActiveImageIdx((i) => (i + 1) % total);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [showLightbox, total]);

  // Stock rules, same as mobile
  const stock = selectedVariant ? Number(selectedVariant.stock) || 0 : 0;
  const isInactive = product.status !== "active";
  const allOutOfStock = product.totalStock <= 0;
  const isOutOfStock = !!selectedVariant && stock <= 0;
  const isUnavailable = isInactive || allOutOfStock || isOutOfStock;
  const safeQty = Math.min(qty, Math.max(stock, 1)); // also covers live stock drops

  // wholesale: lower price per item once the quantity reaches the vendor's minimum
  const ws = wholesaleOf(product.price, product.wholesale);
  const onWs = !!ws && safeQty >= ws.minQty;
  const cur = product.currency || "GHS";

  const variantKey = `${selectedVariant?.color}|${selectedVariant?.size}`;
  useEffect(() => {
    setQty(1);
    setError("");
  }, [variantKey]);

  const vendorPlace = vendor
    ? [vendor.city, titleCase(normRegion(vendor.region))].filter(Boolean).join(", ")
    : "";

  // No option chosen: show the message AND scroll to the options so the buyer sees why nothing happened
  const needOptions = (text) => {
    setError(text);
    optionsRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    setFlash(true);
    setTimeout(() => setFlash(false), 1800);
  };

  const increase = () => {
    if (!selectedVariant) return needOptions("Please select your options first.");
    if (safeQty < stock) setQty(safeQty + 1);
    else setError("No more stock available.");
  };

  const decrease = () => {
    setError("");
    setQty(Math.max(1, safeQty - 1));
  };

  // Writes to carts/{uid}, the same document mobile uses
  const handleAddToCart = (buyNow = false) => {
    if (isUnavailable) return;
    if (!user) return askLogin(buyNow ? "buy this item" : "add items to your cart");
    if (!selectedVariant) return needOptions("Please select an available option before continuing.");

    // Buy Now skips the cart, same as mobile
    if (buyNow) {
      const params = new URLSearchParams({ buy: product.id, q: String(safeQty) });
      if (selectedVariant.variantId) params.set("v", selectedVariant.variantId);
      router.push(`/checkout?${params.toString()}`);
      return;
    }

    const result = addToCart(product, safeQty, selectedVariant);
    if (!result.ok) return setError(result.message);
    setError("");

    setShowToast(true);
    setTimeout(() => setShowToast(false), 2500);
  };

  // Share: the phone share sheet when available, otherwise copy the link (the link shows photo + price when pasted)
  const shareProduct = async () => {
    const url = `${window.location.origin}/products/${product.id}`;
    try {
      if (navigator.share) { await navigator.share({ title: product.title, text: `${product.title} · ${product.displayPrice}`, url }); return; }
    } catch (e) { if (e?.name === "AbortError") return; }
    try { await navigator.clipboard.writeText(url); setShareMsg("Product link copied"); }
    catch { setShareMsg(url); }
    setTimeout(() => setShareMsg(""), 2500);
  };

  const pill = (active, disabled) =>
    `rounded-xl border px-4 py-2 text-sm font-semibold transition ${active
      ? "border-brand-600 bg-brand-600 text-white"
      : "border-ink-200 bg-white text-ink-700 hover:border-ink-300"
    } ${disabled ? "cursor-not-allowed opacity-40 line-through" : ""}`;

  const actionLabel = isUnavailable ? "Unavailable" : null;

  return (
    <div className="container-page py-4 pb-32 md:py-8 md:pb-8">
      {/* Back button (desktop) */}
      <button
        onClick={() => router.back()}
        className="mb-6 hidden items-center gap-1 text-sm font-bold text-ink-500 hover:text-ink-900 md:flex"
      >
        <ChevronLeftIcon size={16} /> Back to products
      </button>

      <div className="grid grid-cols-1 gap-8 md:grid-cols-2 lg:gap-12">
        {/* LEFT: images and video */}
        <div className="select-none space-y-4 [-webkit-touch-callout:none]" onContextMenu={(e) => e.preventDefault()} onDragStart={(e) => e.preventDefault()}>
          <div className="group relative aspect-square overflow-hidden rounded-2xl bg-ink-100" onTouchStart={onTouchStart} onTouchEnd={onTouchEnd}>
            {images.length > 0 ? (
              <>
                <img
                  src={images[activeImageIdx]}
                  alt={product.title}
                  draggable={false}
                  className="pointer-events-none h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                />
                {/* clear cover above the photo: a right-click or long-press lands on this, not on the image, so "Open / Save image" is not offered */}
                <div className="absolute inset-0 cursor-zoom-in" onClick={() => setShowLightbox(true)} />
              </>
            ) : (
              <div className="grid h-full w-full place-items-center text-2xl font-black text-ink-300">
                No Image
              </div>
            )}

            {images.length > 0 && (
              <button
                type="button"
                onClick={(e) => { e.stopPropagation(); download(images[activeImageIdx], `img${activeImageIdx}`); }}
                disabled={!!dlBusy}
                aria-label="Download photo"
                className="absolute right-3 top-3 grid h-10 w-10 place-items-center rounded-full bg-black/55 text-white backdrop-blur transition hover:bg-black/75 active:scale-95 disabled:opacity-60"
              >
                {dlBusy === `img${activeImageIdx}` ? <span className="text-[11px] font-extrabold tabular-nums">{dlPct}%</span> : <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" /><polyline points="7 10 12 15 17 10" /><line x1="12" y1="15" x2="12" y2="3" /></svg>}
              </button>
            )}

            {images.length > 1 && (
              <button
                type="button"
                onClick={(e) => { e.stopPropagation(); prevImg(); }}
                aria-label="Previous photo"
                className="absolute left-3 top-1/2 grid h-9 w-9 -translate-y-1/2 place-items-center rounded-full bg-black/45 text-white backdrop-blur transition hover:bg-black/70 active:scale-95 md:opacity-0 md:group-hover:opacity-100"
              >
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><polyline points="15 18 9 12 15 6" /></svg>
              </button>
            )}
            {images.length > 1 && (
              <button
                type="button"
                onClick={(e) => { e.stopPropagation(); nextImg(); }}
                aria-label="Next photo"
                className="absolute right-3 top-1/2 grid h-9 w-9 -translate-y-1/2 place-items-center rounded-full bg-black/45 text-white backdrop-blur transition hover:bg-black/70 active:scale-95 md:opacity-0 md:group-hover:opacity-100"
              >
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><polyline points="9 18 15 12 9 6" /></svg>
              </button>
            )}
            {images.length > 1 && (
              <span className="absolute bottom-3 right-3 rounded-full bg-black/55 px-2.5 py-1 text-[11px] font-bold text-white backdrop-blur">
                {activeImageIdx + 1} / {total}
              </span>
            )}

            {product.discount > 0 && (
              <span className="absolute left-4 top-4 rounded-full bg-ink-900/85 px-3 py-1 text-xs font-bold text-white">
                -{product.discount}% OFF
              </span>
            )}
          </div>

          {images.length > 1 && (
            <div ref={thumbsRef} className="no-scrollbar flex gap-2 overflow-x-auto">
              {images.map((img, idx) => (
                <button
                  key={idx}
                  onClick={() => setActiveImageIdx(idx)}
                  className={`relative h-20 w-20 shrink-0 overflow-hidden rounded-xl border-2 transition ${activeImageIdx === idx
                      ? "border-brand-600"
                      : "border-transparent opacity-60 hover:opacity-100"
                    }`}
                >
                  <img src={img} alt="" loading="lazy" draggable={false} className="pointer-events-none h-full w-full object-cover" />
                </button>
              ))}
            </div>
          )}

          {product.video && (
            <div className="mt-6">
              <h3 className="mb-3 text-sm font-bold text-ink-900">Product Video</h3>
              <div className="overflow-hidden rounded-2xl bg-black shadow-card">
                <video
                  src={product.video}
                  controls
                  playsInline
                  controlsList="nodownload"
                  preload="metadata"
                  className="aspect-video w-full object-contain"
                  poster={images[0]}
                >
                  Your browser does not support the video tag.
                </video>
              </div>
            </div>
          )}
        </div>

        {/* RIGHT: details */}
        <div className="flex flex-col">
          {product.category && (
            <div className="mb-2">
              <span className="text-xs font-bold uppercase tracking-wider text-brand-600">
                {product.category}
              </span>
            </div>
          )}

          <h1 className="mb-2 text-2xl font-extrabold leading-tight text-ink-900 md:text-3xl">
            {product.title}
          </h1>

          <div className="mb-6 flex items-center gap-2">
            <div className="flex text-amber-500">
              {[1, 2, 3, 4, 5].map((i) => (
                <span key={i}>
                  {i <= Math.round(reviewsState.average) ? (
                    <StarFilledIcon size={16} />
                  ) : (
                    <StarIcon size={16} className="text-ink-200" />
                  )}
                </span>
              ))}
            </div>
            <span className="text-sm font-semibold text-ink-500">
              {reviewsState.average.toFixed(1)} ({reviewsState.count} reviews)
            </span>
            <div className="ml-auto flex items-center gap-2">
              <button
                type="button"
                onClick={shareProduct}
                aria-label="Share product"
                className="grid h-9 w-9 place-items-center rounded-full border border-ink-200 text-ink-600 transition hover:bg-ink-50 active:scale-95"
              >
                <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M4 12v7a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-7" />
                  <polyline points="16 6 12 2 8 6" />
                  <line x1="12" y1="2" x2="12" y2="15" />
                </svg>
              </button>
              <ReportButton
                type="product"
                targetId={product.id}
                targetOwnerId={product.vendorId}
              />
            </div>
          </div>

          {/* Price and stock */}
          <div className="mb-6 flex flex-wrap items-end gap-3">
            <span className="text-3xl font-extrabold text-ink-900">
              {onWs ? formatPrice(ws.price, cur) : product.displayPrice}
            </span>
            {onWs && (
              <span className="mb-1 text-lg font-medium text-ink-400 line-through">{product.displayPrice}</span>
            )}
            {!onWs && product.displayOldPrice && (
              <span className="mb-1 text-lg font-medium text-ink-400 line-through">
                {product.displayOldPrice}
              </span>
            )}
            {allOutOfStock ? (
              <span className="mb-1 rounded-full bg-rose-500 px-3 py-0.5 text-xs font-bold text-white">
                Out of Stock
              </span>
            ) : (
              selectedVariant && (
                <span
                  className={`mb-1 text-sm font-bold ${stock <= 0 ? "text-rose-500" : stock < 10 ? "text-amber-500" : "text-emerald-500"
                    }`}
                >
                  {stock > 0 ? `${stock} in stock` : "Out of stock"}
                </span>
              )
            )}
          </div>

          {/* The vendor's own price, shown to everyone when it differs from the converted price above (same numbers as Google Shopping) */}
          {!onWs && formatPrice(product.price, cur) !== product.displayPrice && (
            <p className="-mt-4 mb-6 text-xs text-ink-500">
              Vendor price: <span className="font-semibold">{formatPrice(product.price, cur)}</span>. Shown above in your currency.
            </p>
          )}

          {ws && (
            <div
              className={`mb-6 rounded-xl border px-4 py-3 text-sm font-bold ${
                onWs ? "border-emerald-200 bg-emerald-50 text-emerald-700" : "border-amber-200 bg-amber-50 text-amber-800"
              }`}
            >
              🏷️{" "}
              {onWs
                ? `Wholesale price applied: ${formatPrice(ws.price, cur)} each for ${safeQty} items`
                : `Buy ${ws.minQty} or more and pay ${formatPrice(ws.price, cur)} each (save ${formatPrice(
                    product.price - ws.price,
                    cur
                  )} per item)`}
            </div>
          )}

          {/* Vendor card */}
          {vendor && (
            <div className="mb-8 flex items-center justify-between rounded-2xl border border-ink-200 bg-white p-4 shadow-sm">
              <div className="flex items-center gap-3">
                {vendor.avatar ? (
                  <img src={vendor.avatar} alt={vendor.name} className="h-12 w-12 shrink-0 rounded-full object-cover" />
                ) : (
                  <span className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-brand-50 text-lg font-extrabold text-brand-600">
                    {vendor.name.charAt(0)}
                  </span>
                )}
                <div>
                  <span className="flex items-center gap-1 font-bold text-ink-900">
                    {vendor.name}
                    {verified && <VerifiedBadge size={16} className="shrink-0" />}
                  </span>
                  {vendorPlace && (
                    <p className="mt-0.5 flex items-center gap-1 text-xs text-ink-500">
                      <MapPinIcon size={12} /> {vendorPlace}
                    </p>
                  )}
                  {vendor.joined && (
                    <p className="text-xs text-ink-400">Joined {vendor.joined}</p>
                  )}
                </div>
              </div>
              <button
                onClick={() => router.push(`/vendors/${vendor.id}`)}
                className="btn-outline px-3 py-1.5 text-xs"
              >
                Visit Store
              </button>
            </div>
          )}

          {/* Options (scrolled to when a buyer taps Buy Now / Add to Cart without choosing) */}
          <div
            ref={optionsRef}
            className={`scroll-mt-24 rounded-2xl transition-shadow duration-300 ${flash ? "ring-2 ring-rose-300 ring-offset-4" : ""}`}
          >
          {/* Color */}
          {colors.length > 0 && (
            <div className="mb-6">
              <h3 className="mb-3 text-sm font-bold text-ink-900">Color</h3>
              <div className="flex flex-wrap gap-2">
                {colors.map((c) => (
                  <button
                    key={c.name}
                    disabled={c.soldOut}
                    onClick={() => selectColor(c.name)}
                    className={pill(selectedColor === c.name, c.soldOut)}
                  >
                    {c.name}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Size */}
          {sizes.length > 0 && (
            <div className="mb-6">
              <h3 className="mb-3 text-sm font-bold text-ink-900">Size</h3>
              <div className="flex flex-wrap gap-2">
                {sizes.map((s) => (
                  <button
                    key={s.name}
                    disabled={s.stock <= 0}
                    onClick={() => selectSize(s.name)}
                    className={pill(selectedSize === s.name, s.stock <= 0)}
                  >
                    {s.name}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Quantity */}
          <div className="mb-4 flex items-center justify-between">
            <h3 className="text-sm font-bold text-ink-900">Quantity</h3>
            <div className="flex items-center rounded-xl border border-ink-200 bg-white">
              <button
                onClick={decrease}
                className="grid h-10 w-10 place-items-center text-ink-600 hover:bg-ink-50 disabled:opacity-50"
                disabled={safeQty <= 1}
              >
                <span className="text-lg font-bold">-</span>
              </button>
              <span className="w-10 text-center text-sm font-bold">{safeQty}</span>
              <button
                onClick={increase}
                className="grid h-10 w-10 place-items-center text-ink-600 hover:bg-ink-50 disabled:opacity-50"
                disabled={!!selectedVariant && safeQty >= stock}
              >
                <span className="text-lg font-bold">+</span>
              </button>
            </div>
          </div>

          {error && <p className="mb-4 text-xs font-semibold text-rose-500">{error}</p>}
          </div>

          {isInactive && (
            <div className="mb-4 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm font-semibold text-amber-700">
              This product is currently inactive.
            </div>
          )}

          {/* Desktop actions */}
          <div className="mb-8 mt-4 hidden gap-3 md:flex">
            <button
              onClick={() => (user ? toggleSaveProduct(product.id) : askLogin("save products"))}
              className={`btn-outline w-12 shrink-0 ${isSaved ? "border-rose-200 bg-rose-50 text-rose-500" : ""}`}
              aria-label={isSaved ? "Remove from saved" : "Save product"}
            >
              <HeartIcon size={20} fill={isSaved ? "currentColor" : "none"} />
            </button>
            <button
              onClick={() => handleAddToCart(false)}
              disabled={isUnavailable}
              className="btn-outline flex-1 border-2 border-brand-600 py-3 text-brand-700"
            >
              {actionLabel || "Add to Cart"}
            </button>
            <button
              onClick={() => handleAddToCart(true)}
              disabled={isUnavailable}
              className="btn-primary flex-1 py-3"
            >
              {actionLabel || "Buy Now"}
            </button>
          </div>

          {/* Description */}
          {product.description && (
            <div className="border-t border-ink-100 pt-6">
              <h3 className="mb-2 text-sm font-bold text-ink-900">Description</h3>
              <p className="whitespace-pre-line text-sm leading-relaxed text-ink-600">
                {product.description}
              </p>
            </div>
          )}
        </div>
      </div>

      <PromoBanner compact className="mt-10" />

      {/* Reviews */}
      <div className="mt-12 max-w-3xl">
        <ReviewSection
          productId={product.id}
          reviews={reviewsState.reviews}
          own={reviewsState.own}
          done={reviewsState.done}
          loadingMore={reviewsState.loadingMore}
          loadMore={reviewsState.loadMore}
          onChanged={reviewsState.refresh}
          average={reviewsState.average}
          count={reviewsState.count}
          loading={reviewsState.loading}
        />
      </div>

      <MoreFromVendor vendor={vendor} productId={product.id} verified={verified} />

      {/* Mobile sticky action bar (sits above BottomNav) */}
      <div className="fixed inset-x-0 bottom-[68px] z-40 border-t border-ink-100 bg-white p-3 shadow-[0_-4px_12px_rgba(0,0,0,0.05)] md:hidden">
        <div className="flex gap-2">
          <button
            onClick={() => (user ? toggleSaveProduct(product.id) : askLogin("save products"))}
            className={`grid w-12 shrink-0 place-items-center rounded-xl border transition ${isSaved ? "border-rose-200 bg-rose-50 text-rose-500" : "border-ink-200 text-ink-600"
              }`}
            aria-label={isSaved ? "Remove from saved" : "Save product"}
          >
            <HeartIcon size={20} fill={isSaved ? "currentColor" : "none"} />
          </button>
          <button
            onClick={() => handleAddToCart(false)}
            disabled={isUnavailable}
            className="flex-1 rounded-xl border-2 border-brand-600 py-3 text-sm font-bold text-brand-700 transition active:scale-[.98] disabled:opacity-50"
          >
            {actionLabel || "Add to Cart"}
          </button>
          <button
            onClick={() => handleAddToCart(true)}
            disabled={isUnavailable}
            className="flex-1 rounded-xl bg-brand-600 py-3 text-sm font-bold text-white transition active:scale-[.98] disabled:opacity-50"
          >
            {actionLabel || "Buy Now"}
          </button>
        </div>
      </div>

      {/* Lightbox */}
      {showLightbox && (
        <div
          className="fixed inset-0 z-[100] flex select-none items-center justify-center bg-black/90 p-4 [-webkit-touch-callout:none]"
          onClick={() => setShowLightbox(false)}
          onContextMenu={(e) => e.preventDefault()}
          onDragStart={(e) => e.preventDefault()}
        >
          <div className="flex h-full w-full items-center justify-center" onTouchStart={onTouchStart} onTouchEnd={onTouchEnd}>
            <img src={images[activeImageIdx]} alt="" draggable={false} className="pointer-events-none max-h-full max-w-full object-contain" />
          </div>
          {total > 1 && (
            <>
              <button type="button" aria-label="Previous photo" onClick={(e) => { e.stopPropagation(); prevImg(); }}
                className="absolute left-3 top-1/2 grid h-11 w-11 -translate-y-1/2 place-items-center rounded-full bg-white/15 text-white backdrop-blur hover:bg-white/25">
                <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><polyline points="15 18 9 12 15 6" /></svg>
              </button>
              <button type="button" aria-label="Next photo" onClick={(e) => { e.stopPropagation(); nextImg(); }}
                className="absolute right-3 top-1/2 grid h-11 w-11 -translate-y-1/2 place-items-center rounded-full bg-white/15 text-white backdrop-blur hover:bg-white/25">
                <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><polyline points="9 18 15 12 9 6" /></svg>
              </button>
              <span className="absolute bottom-6 left-1/2 -translate-x-1/2 rounded-full bg-white/15 px-3 py-1 text-xs font-bold text-white backdrop-blur">{activeImageIdx + 1} / {total}</span>
            </>
          )}
          <button
            className="absolute right-6 top-6 text-3xl font-light text-white"
            onClick={() => setShowLightbox(false)}
          >
            &times;
          </button>
        </div>
      )}
 
      {shareMsg && (
        <div className="fixed left-1/2 top-20 z-[100] -translate-x-1/2 rounded-full bg-ink-900 px-6 py-3 text-sm font-bold text-white shadow-xl">
          {shareMsg}
        </div>
      )}

      {/* Toast */}
      {showToast && (
        <div className="fixed left-1/2 top-20 z-[100] flex -translate-x-1/2 items-center gap-2 rounded-full bg-ink-900 px-6 py-3 text-sm font-bold text-white shadow-xl animate-in fade-in slide-in-from-top-4 duration-300">
          <CheckIcon size={16} className="text-emerald-400" />
          Added to Cart
        </div>
      )}
    </div>
  );
}