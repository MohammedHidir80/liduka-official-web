// أَعُوذُ بِاللَّهِ مِنَ الشَّيْطَانِ الرَّجِيمِ  (A'udhu billahi minash-shaytanir-rajim)
// بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ  (Bismillahir-Rahmanir-Rahim)

"use client";
// app/vendor/products/new/page.js — step-by-step add product (same steps and look as the mobile app).
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { addDoc, updateDoc, getDoc, getDocs, collection, doc, serverTimestamp } from "firebase/firestore";
import { httpsCallable } from "firebase/functions";
import { auth, db, functions } from "@/lib/firebase";
import { useAuth } from "@/context/AuthContext";
import { uploadToR2 } from "@/lib/r2";
import ImageCropper from "@/components/ImageCropper";
import VideoTrimmer, { MAX_CLIP, MIN_CLIP } from "@/components/VideoTrimmer";
import { buildVariants, emptyVariant, validateVariants } from "@/lib/vendorProducts";

// Delivery size decides the delivery fee. Keep these keys in sync with the mobile app and the delivery pricing settings.
const DELIVERY_CLASSES = [
  { key: "small", label: "Small", hint: "Phone, shoes, clothes · under 2 kg" },
  { key: "medium", label: "Medium", hint: "Blender, small TV, box of goods · 2–10 kg" },
  { key: "large", label: "Large", hint: "Microwave, big TV, mattress · 10–30 kg" },
  { key: "heavy", label: "Heavy", hint: "Fridge, sofa, heavy items · over 30 kg" },
];
const STEPS = ["Basic Info", "Media", "Stock", "Review"];
const MAX_IMG = 10 * 1024 * 1024;
const MAX_IMAGES = 10; // photos per product
const MAX_VIDEO = 500 * 1024 * 1024; // the file you pick (it is cut down to 2 minutes after upload)
const MAX_SOURCE_SECONDS = 600; // longest file you can pick: 10 minutes
const VIDEO_EXT = /\.(mp4|mov|m4v|webm|3gp|mkv)$/i;

const videoDuration = (file) =>
  new Promise((resolve, reject) => {
    const v = document.createElement("video");
    v.preload = "metadata";
    v.onloadedmetadata = () => { URL.revokeObjectURL(v.src); resolve(v.duration); };
    v.onerror = () => reject(new Error("Could not read this video."));
    v.src = URL.createObjectURL(file);
  });

// Draft saving: text fields go to localStorage, the cropped photos to IndexedDB (files don't fit in localStorage).
const idbOpen = () => new Promise((res, rej) => {
  const r = indexedDB.open("liduka-drafts", 1);
  r.onupgradeneeded = () => r.result.createObjectStore("kv");
  r.onsuccess = () => res(r.result);
  r.onerror = () => rej(r.error);
});
const idbDo = async (mode, fn) => {
  const db0 = await idbOpen();
  return new Promise((res, rej) => {
    const q = fn(db0.transaction("kv", mode).objectStore("kv"));
    q.onsuccess = () => res(q.result);
    q.onerror = () => rej(q.error);
  });
};
const idbGet = (k) => idbDo("readonly", (st) => st.get(k));
const idbSet = (k, v) => idbDo("readwrite", (st) => st.put(v, k));
const idbDel = (k) => idbDo("readwrite", (st) => st.delete(k));

// preview of a chosen file (created once, cleaned up)
function Thumb({ file, className = "" }) {
  const [url, setUrl] = useState("");
  useEffect(() => {
    if (!file) return setUrl("");
    const u = URL.createObjectURL(file);
    setUrl(u);
    return () => URL.revokeObjectURL(u);
  }, [file]);
  // eslint-disable-next-line @next/next/no-img-element
  return url ? <img src={url} alt="" className={className} /> : null;
}

const Label = ({ children }) => (
  <p className="mb-1.5 mt-4 text-xs font-extrabold uppercase tracking-wide text-ink-500">{children}</p>
);
const Chip = ({ on, onClick, children }) => (
  <button type="button" onClick={onClick}
    className={`rounded-full border px-3.5 py-2 text-xs font-bold ${on ? "border-brand-600 bg-brand-600 text-white" : "border-ink-100 bg-white text-ink-900"}`}>
    {children}
  </button>
);
const Row = ({ label, value }) => (
  <div className="flex justify-between gap-3 px-3 py-2.5 text-sm">
    <span className="text-ink-500">{label}</span>
    <span className="truncate text-right font-bold text-ink-900">{value}</span>
  </div>
);

export default function AddProductPage() {
  const router = useRouter();
  const { user: me } = useAuth();
  const cur = me?.symbol || me?.currency || "";

  const [step, setStep] = useState(1);
  const [name, setName] = useState("");
  const [price, setPrice] = useState("");
  const [description, setDescription] = useState("");
  const [categories, setCategories] = useState([]);
  const [category, setCategory] = useState("");
  const [subcategories, setSubcategories] = useState([]);
  const [images, setImages] = useState([]); // File[] max 10
  const [video, setVideo] = useState(null);
  const [videoDur, setVideoDur] = useState(null); // seconds, null if the browser could not read it
  const [trim, setTrim] = useState({ start: 0, end: MAX_CLIP }); // the part of the video to keep
  const [stage, setStage] = useState(""); // text shown on the button while the video is being cut
  const [cropQueue, setCropQueue] = useState([]); // images waiting to be cropped
  const [variants, setVariants] = useState([emptyVariant()]);
  const [wsOn, setWsOn] = useState(false);
  const [wsMin, setWsMin] = useState("");
  const [wsPrice, setWsPrice] = useState("");
  const [deliveryClass, setDeliveryClass] = useState("");
  const [progress, setProgress] = useState(0);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [draftNote, setDraftNote] = useState("");
  const uid = me?.uid || me?.id || (me ? auth.currentUser?.uid : null) || null;
  const draftKey = uid ? `liduka:addProduct:${uid}` : null;
  const restored = useRef(false); // true once we have looked for a saved draft
  const finished = useRef(false); // true after publishing, so nothing is saved again

  // bring back a saved draft (once, when we know who the vendor is)
  useEffect(() => {
    if (!draftKey || restored.current) return;
    restored.current = true;
    (async () => {
      try {
        const raw = localStorage.getItem(draftKey);
        if (!raw) return;
        const d = JSON.parse(raw);
        setName(d.name || ""); setPrice(d.price || ""); setDescription(d.description || "");
        setCategory(d.category || ""); setSubcategories(d.subcategories || []);
        if (Array.isArray(d.variants) && d.variants.length) setVariants(d.variants);
        setWsOn(!!d.wsOn); setWsMin(d.wsMin || ""); setWsPrice(d.wsPrice || ""); setDeliveryClass(d.deliveryClass || "");
        const imgs = await idbGet(draftKey).catch(() => null);
        if (Array.isArray(imgs) && imgs.length) setImages(imgs.slice(0, MAX_IMAGES));
        if (d.step > 1) setStep(Math.min(d.step, 4));
        setDraftNote(d.hadVideo ? "We brought back your draft. Your video wasn't saved, so add it again if you want one." : "We brought back your draft.");
      } catch { /* a broken draft is ignored */ }
    })();
  }, [draftKey]);

  // save the draft a moment after every change
  useEffect(() => {
    if (!draftKey || !restored.current || finished.current) return;
    const t = setTimeout(() => {
      try {
        const empty = !name && !price && !description && !category && images.length === 0 && !video &&
          variants.every((v) => !v.size && !v.color && !v.stock);
        if (empty) { localStorage.removeItem(draftKey); idbDel(draftKey).catch(() => {}); return; }
        localStorage.setItem(draftKey, JSON.stringify({
          step, name, price, description, category, subcategories, variants, wsOn, wsMin, wsPrice, deliveryClass, hadVideo: !!video,
        }));
        idbSet(draftKey, images).catch(() => {});
      } catch { /* storage full or blocked: skip */ }
    }, 500);
    return () => clearTimeout(t);
  }, [draftKey, step, name, price, description, category, subcategories, variants, wsOn, wsMin, wsPrice, deliveryClass, images, video]);

  const clearDraft = () => {
    if (!draftKey) return;
    try { localStorage.removeItem(draftKey); } catch {}
    idbDel(draftKey).catch(() => {});
  };
  const startOver = () => {
    if (!window.confirm("Throw away this draft and start again?")) return;
    clearDraft();
    setName(""); setPrice(""); setDescription(""); setCategory(""); setSubcategories([]);
    setImages([]); setVideo(null); setVariants([emptyVariant()]); setWsOn(false); setWsMin(""); setWsPrice("");
    setDeliveryClass(""); setStep(1); setDraftNote(""); setError("");
  };

  useEffect(() => {
    getDocs(collection(db, "categories")).then((snap) =>
      setCategories(snap.docs.map((d) => ({ id: d.id, subcategories: d.data().subcategories || [] })))
    );
  }, []);

  const subOptions = categories.find((c) => c.id === category)?.subcategories || [];
  const subName = (s) => (typeof s === "string" ? s : s.name);
  const totalStock = variants.reduce((s, v) => s + (parseInt(v.stock, 10) || 0), 0);
  const setV = (i, k, val) => setVariants((p) => p.map((v, j) => (j === i ? { ...v, [k]: val } : v)));
  const toggleSub = (n) => setSubcategories((p) => (p.includes(n) ? p.filter((x) => x !== n) : [...p, n]));

  const addImages = (files) => {
    setError("");
    const ok = [];
    for (const f of Array.from(files || [])) {
      if (!f.type.startsWith("image/")) { setError("Please choose image files only."); continue; }
      if (f.size > MAX_IMG) { setError("Images must be under 10MB."); continue; }
      ok.push(f);
    }
    setCropQueue((q) => [...q, ...ok.slice(0, Math.max(0, MAX_IMAGES - images.length - q.length))]);
  };

  const pickVideo = async (file) => {
    if (!file) return;
    setError("");
    if (!file.type.startsWith("video/") && !VIDEO_EXT.test(file.name || "")) return setError("Please choose a video file.");
    if (file.size > MAX_VIDEO) return setError("Video must be under 500MB.");
    let d = null;
    try { d = await videoDuration(file); } catch { /* some phone formats can't be read by the browser: accept it */ }
    if (d != null && d < MIN_CLIP) return setError("Video must be at least 10 seconds.");
    if (d != null && d > MAX_SOURCE_SECONDS) return setError("Video can be at most 10 minutes. Please shorten it first.");
    setVideo(file);
    setVideoDur(d);
    setTrim({ start: 0, end: d == null ? MAX_CLIP : Math.min(d, MAX_CLIP) });
  };

  // returns an error message, or "" when the step is fine
  const check = (s) => {
    if (s === 1) {
      if (!name.trim()) return "Product name is required.";
      if (!(parseFloat(price) > 0)) return "Enter a valid price.";
      if (!category) return "Choose a category.";
      if (subcategories.length === 0) return "Choose at least one subcategory.";
    }
    if (s === 2 && images.length === 0) return "Add at least one product image.";
    if (s === 2 && video && videoDur != null) {
      const kept = trim.end - trim.start;
      if (kept > MAX_CLIP + 0.5 || kept < MIN_CLIP - 0.5) return "Choose between 10 seconds and 2 minutes of the video.";
    }
    if (s === 3) {
      if (wsOn) {
        const q = parseInt(wsMin, 10), wp = parseFloat(wsPrice);
        if (!(q >= 2)) return "Wholesale minimum quantity must be 2 or more.";
        if (!(wp > 0) || wp >= parseFloat(price)) return "The wholesale price must be lower than the normal price.";
      }
      if (!deliveryClass) return "Choose the delivery size. It sets the delivery fee.";
      if (variants.some((v) => v.stock === "" || v.stock == null)) return "Enter the stock for every variant.";
      const vErr = validateVariants(variants);
      if (vErr) return vErr;
    }
    return "";
  };

  const go = (n) => { setError(""); setStep(n); if (typeof window !== "undefined") window.scrollTo({ top: 0, behavior: "smooth" }); };
  const next = () => { const e = check(step); if (e) return setError(e); go(step + 1); };
  const back = () => (saving ? null : step === 1 ? router.back() : go(step - 1));

  const submit = async () => {
    for (const s of [1, 2, 3]) { const e = check(s); if (e) { setError(e); return setStep(s); } }
    const user = auth.currentUser;
    if (!user) return setError("You must be logged in.");

    setSaving(true); setProgress(0); setError("");
    try {
      const userSnap = await getDoc(doc(db, "users", user.uid));
      if (!userSnap.exists()) throw new Error("User profile not found.");
      const u = userSnap.data();
      // Currency and country come from the account (set by the server from the IP), never guessed.
      if (!u.currency || !u.symbol || !u.countryCode)
        throw new Error("Your account's country isn't set up yet. Please log out and log in again, or contact support.");

      const productRef = await addDoc(collection(db, "products"), {
        name: name.trim(),
        price: parseFloat(price),
        currency: u.currency,
        symbol: u.symbol,
        shipsInternationally: !!u.shipsInternationally,
        description: description.trim(),
        subcategory: subcategories[0],
        subcategories,
        category,
        deliveryClass,
        wholesale: wsOn ? { minQty: parseInt(wsMin, 10), price: parseFloat(wsPrice) } : null,
        vendorId: user.uid,
        vendorName: u.fullName || "Vendor",
        vendorEmail: u.email || null,
        city: u.city || null,
        region: u.region || null,
        country: u.country || null,
        countryCode: u.countryCode || null,
        status: "uploading",
        createdAt: serverTimestamp(),
      });

      const total = images.length + (video ? 1 : 0);
      let done = 0;
      const imageUrls = [];
      for (const [i, file] of images.entries()) {
        const ext = (file.name.split(".").pop() || "jpg").toLowerCase();
        imageUrls.push(
          await uploadToR2({
            file, kind: "product", vendorId: user.uid, productId: productRef.id,
            fileName: `product-${user.uid}-${Date.now()}-${i}.${ext}`,
          })
        );
        setProgress(++done / total);
      }
      let videoUrl = null;
      if (video) {
        // uploaded as it is; if it needs cutting (longer than 2 minutes, or trimmed) the server makes the short version
        const whole = videoDur != null && videoDur <= MAX_CLIP + 0.5 && trim.start < 0.3 && trim.end > videoDur - 0.3;
        const uploaded = await uploadToR2({
          file: video, kind: "product", vendorId: user.uid, productId: productRef.id,
          fileName: `video-${whole ? "" : "src-"}${user.uid}-${Date.now()}.mp4`,
          onProgress: (p) => setProgress((done + p) / total),
        });
        setProgress(++done / total);
        if (whole) {
          videoUrl = uploaded;
        } else {
          setStage("Cutting your video…");
          const key = new URL(uploaded).pathname.replace(/^\//, "");
          const res = await httpsCallable(functions, "trimProductVideo", { timeout: 540000 })({
            productId: productRef.id, key, start: trim.start, end: trim.end,
          });
          videoUrl = res.data.url;
        }
      }

      await updateDoc(productRef, {
        ...buildVariants(variants),
        images: imageUrls,
        video: videoUrl,
        status: "active",
        stockUpdatedAt: serverTimestamp(),
      });
      finished.current = true;
      clearDraft();
      router.push("/vendor/products");
    } catch (err) {
      console.error(err);
      setError(err.message || "Could not add product.");
      setSaving(false);
      setStage("");
    }
  };

  const last = STEPS.length;
  const dClass = DELIVERY_CLASSES.find((c) => c.key === deliveryClass)?.label || "—";

  return (
    <div className="container-page max-w-2xl pb-28 pt-4">
      {/* header */}
      <div className="flex items-center justify-between border-b border-ink-100 pb-3">
        <button onClick={back} disabled={saving} className="grid h-9 w-9 place-items-center rounded-xl text-xl text-ink-900 hover:bg-ink-100" aria-label="Back">←</button>
        <h1 className="text-[17px] font-extrabold text-ink-900">Add Product</h1>
        <button type="button" onClick={step === last ? submit : next} disabled={saving}
          className="rounded-xl bg-brand-600 px-4 py-2 text-sm font-extrabold text-white disabled:opacity-70">
          {saving ? `${Math.round(progress * 100)}%` : step === last ? "Publish" : "Next"}
        </button>
      </div>

      {draftNote && (
        <div className="mt-3 flex items-center justify-between gap-3 rounded-xl border border-brand-600/30 bg-brand-50 p-3 text-xs text-ink-900">
          <span>{draftNote}</span>
          <button type="button" onClick={startOver} className="shrink-0 font-extrabold text-brand-600">Start over</button>
        </div>
      )}

      {/* progress */}
      <div className="mb-1.5 mt-4 flex justify-between text-xs font-bold">
        <span className="text-ink-500">Step {step} of {last}</span>
        <span className="font-extrabold text-brand-600">{STEPS[step - 1]}</span>
      </div>
      <div className="mb-5 h-1 overflow-hidden rounded bg-ink-100">
        <div className="h-full rounded bg-brand-600 transition-all" style={{ width: `${(step / last) * 100}%` }} />
      </div>

      {/* STEP 1 */}
      {step === 1 && (
        <div>
          <Label>Product Name *</Label>
          <input className="input" placeholder="e.g. Premium Cotton T-Shirt" value={name} onChange={(e) => setName(e.target.value)} />
          <Label>Description</Label>
          <textarea className="input min-h-24" placeholder="Describe your product..." value={description} onChange={(e) => setDescription(e.target.value)} />
          <Label>{`Price (${cur}) *`}</Label>
          <input className="input" inputMode="decimal" placeholder="0.00" value={price} onChange={(e) => setPrice(e.target.value.replace(/[^0-9.]/g, ""))} />
          <Label>Category *</Label>
          <div className="flex flex-wrap gap-2">
            {categories.map((c) => (
              <Chip key={c.id} on={category === c.id} onClick={() => { setCategory(c.id); setSubcategories([]); }}>{c.id}</Chip>
            ))}
          </div>
          {!!category && (
            <>
              <Label>Subcategories * (pick one or more)</Label>
              {subOptions.length === 0 ? (
                <p className="text-sm text-ink-500">No subcategories yet for this category.</p>
              ) : (
                <div className="flex flex-wrap gap-2">
                  {subOptions.map((s) => (
                    <Chip key={subName(s)} on={subcategories.includes(subName(s))} onClick={() => toggleSub(subName(s))}>{subName(s)}</Chip>
                  ))}
                </div>
              )}
            </>
          )}
        </div>
      )}

      {/* STEP 2 */}
      {step === 2 && (
        <div>
          <p className="mb-4 text-sm text-ink-500">Add up to {MAX_IMAGES} images. The first image is the main product photo.</p>
          <div className="mb-4 grid grid-cols-3 gap-2.5">
            {images.map((f, i) => (
              <div key={i} className="relative aspect-[4/3] overflow-hidden rounded-2xl">
                <Thumb file={f} className="h-full w-full object-cover" />
                <button type="button" onClick={() => setImages((p) => p.filter((_, j) => j !== i))}
                  className="absolute right-1 top-1 grid h-6 w-6 place-items-center rounded-full bg-black/50 text-sm text-white" aria-label="Remove image">×</button>
                {i === 0 && <span className="absolute left-1 top-1 rounded bg-brand-600 px-1.5 py-0.5 text-[9px] font-black text-white">MAIN</span>}
              </div>
            ))}
            {images.length + cropQueue.length < MAX_IMAGES && (
              <label className="flex aspect-[4/3] cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed border-ink-100 bg-white">
                <span className="text-3xl leading-none text-brand-600">+</span>
                <span className="mt-1 text-[11px] text-ink-500">Add Image ({images.length}/{MAX_IMAGES})</span>
                <input type="file" accept="image/*" multiple hidden onChange={(e) => { addImages(e.target.files); e.target.value = ""; }} />
              </label>
            )}
          </div>

          <Label>Video (optional, video helps your product stand out and gain more visibility. Pick a video up to 10 minutes and choose the best 2 minutes)</Label>
          {video ? (
            <VideoTrimmer file={video} duration={videoDur} value={trim} onChange={setTrim}
              onRemove={() => { setVideo(null); setVideoDur(null); }} />
          ) : (
            <label className="flex cursor-pointer items-center rounded-xl border border-dashed border-ink-100 bg-white p-3.5">
              <span className="text-xl text-brand-600">🎥</span>
              <span className="ml-2.5 font-bold text-ink-900">Pick a video from device</span>
              <input type="file" accept="video/*" className="sr-only" onChange={(e) => { pickVideo(e.target.files?.[0]); e.target.value = ""; }} />
            </label>
          )}
          <div className="mt-4 rounded-xl border border-brand-600/30 bg-brand-50 p-3 text-xs text-ink-900">
            A short video shows up in Reels and helps your product sell.
          </div>
        </div>
      )}

      {/* STEP 3 */}
      {step === 3 && (
        <div>
          <div className="mb-4 rounded-xl border border-brand-600/30 bg-brand-50 p-3.5 text-xs text-ink-900">
            <p className="text-[13px] font-extrabold">How variants work</p>
            <p className="mt-1 text-ink-500">Add one variant for each version of this product that has the <b className="text-ink-900">same price</b>, with how many you have in stock.</p>
            <ul className="mt-2 space-y-1.5">
              <li><b>Different colours:</b> Variant 1 → Colour <i>Black</i>. Variant 2 → Colour <i>White</i>.</li>
              <li><b>Different sizes:</b> Variant 1 → Size <i>M</i>. Variant 2 → Size <i>L</i>.</li>
              <li><b>Colours and sizes:</b> fill both boxes, for example Size <i>M</i> + Colour <i>Black</i>, then Size <i>L</i> + Colour <i>Black</i>.</li>
              <li><b>Different flavours or scents:</b> skip the Size box and type each flavour or scent in the Colour/Flavour/Scent box.</li>
              <li><b>Only one version?</b> Leave Size and Colour empty and just enter the stock.</li>
            </ul>
            <p className="mt-2 font-bold text-amber-900">Different price? Add it as a separate product instead.</p>
          </div>
          {variants.map((v, i) => (
            <div key={i} className="mb-2.5 rounded-xl border border-ink-100 bg-white p-3">
              <div className="mb-2.5 flex items-center justify-between">
                <span className="font-extrabold text-ink-900">Variant {i + 1}</span>
                {variants.length > 1 && (
                  <button type="button" onClick={() => setVariants((p) => p.filter((_, j) => j !== i))} className="text-xl text-red-500" aria-label="Remove variant">×</button>
                )}
              </div>
              <div className="mb-2 grid grid-cols-2 gap-2">
                <input className="input" placeholder="Size (M, L…)" value={v.size || ""} onChange={(e) => setV(i, "size", e.target.value)} />
                <input className="input" placeholder="Colour / Flavour / Scent" value={v.color || ""} onChange={(e) => setV(i, "color", e.target.value)} />
              </div>
              <input className="input" inputMode="numeric" placeholder="Stock quantity *" value={v.stock ?? ""} onChange={(e) => setV(i, "stock", e.target.value.replace(/[^0-9]/g, ""))} />
            </div>
          ))}
          <button type="button" onClick={() => setVariants((p) => [...p, emptyVariant()])}
            className="flex w-full items-center justify-center gap-1 rounded-xl bg-brand-50 py-3 text-xs font-extrabold text-brand-600">+ Add Variant</button>
          <p className="mt-3 text-center text-xs text-ink-500">Total stock: <b className="text-ink-900">{totalStock}</b></p>

          <Label>Wholesale (optional)</Label>
          <button type="button" onClick={() => setWsOn(!wsOn)}
            className={`flex w-full items-center rounded-xl border-[1.5px] p-3 text-left ${wsOn ? "border-brand-600 bg-brand-50" : "border-ink-100 bg-white"}`}>
            <span className={`grid h-5 w-5 shrink-0 place-items-center rounded border text-xs ${wsOn ? "border-brand-600 bg-brand-600 text-white" : "border-ink-300"}`}>{wsOn ? "✓" : ""}</span>
            <span className="ml-2.5 flex-1">
              <span className="block text-sm font-extrabold text-ink-900">I also sell wholesale</span>
              <span className="mt-0.5 block text-xs text-ink-500">Buyers get a lower price per item when they buy enough.</span>
            </span>
          </button>
          {wsOn && (
            <>
              <div className="mt-2 grid grid-cols-2 gap-2">
                <input className="input" inputMode="numeric" placeholder="Min quantity (e.g. 10)" value={wsMin} onChange={(e) => setWsMin(e.target.value.replace(/[^0-9]/g, ""))} />
                <input className="input" inputMode="decimal" placeholder="Price per item" value={wsPrice} onChange={(e) => setWsPrice(e.target.value.replace(/[^0-9.]/g, ""))} />
              </div>
              {parseInt(wsMin, 10) >= 2 && parseFloat(wsPrice) > 0 && parseFloat(price) > 0 && (
                <p className="mt-2 text-xs text-ink-500">
                  Example: {wsMin} items cost {cur}{(parseInt(wsMin, 10) * parseFloat(wsPrice)).toFixed(2)} instead of {cur}{(parseInt(wsMin, 10) * parseFloat(price)).toFixed(2)}.
                </p>
              )}
            </>
          )}

          <Label>Delivery size *</Label>
          <p className="mb-2.5 text-xs text-ink-500">Pick the size of ONE item as packed. The delivery fee depends on it, and riders can check it at pickup.</p>
          {DELIVERY_CLASSES.map((c) => {
            const on = deliveryClass === c.key;
            return (
              <button type="button" key={c.key} onClick={() => setDeliveryClass(c.key)}
                className={`mb-2 flex w-full items-center rounded-xl border-[1.5px] p-3 text-left ${on ? "border-brand-600 bg-brand-50" : "border-ink-100 bg-white"}`}>
                <span className={`grid h-5 w-5 shrink-0 place-items-center rounded-full border-2 ${on ? "border-brand-600" : "border-ink-300"}`}>
                  {on && <span className="h-2.5 w-2.5 rounded-full bg-brand-600" />}
                </span>
                <span className="ml-2.5 flex-1">
                  <span className="block text-sm font-extrabold text-ink-900">{c.label}</span>
                  <span className="mt-0.5 block text-xs text-ink-500">{c.hint}</span>
                </span>
              </button>
            );
          })}
        </div>
      )}

      {/* STEP 4 */}
      {step === 4 && (
        <div>
          <h2 className="mb-4 text-lg font-extrabold text-ink-900">Review Your Product</h2>
          <div className="mb-4 overflow-hidden rounded-2xl border border-ink-100 bg-white">
            {images[0] && <Thumb file={images[0]} className="h-44 w-full object-cover" />}
            <div className="p-3.5">
              <p className="text-[11px] font-bold uppercase text-ink-500">{category}{subcategories.length ? ` · ${subcategories.join(", ")}` : ""}</p>
              <p className="mt-1 text-lg font-black text-ink-900">{name}</p>
              <p className="mt-1.5 text-xl font-black text-brand-600">{cur}{parseFloat(price || 0).toFixed(2)}</p>
              <p className="mt-1 text-xs text-ink-500">Stock: {totalStock}{totalStock < 10 ? "  ⚠️ low" : ""}</p>
              {!!description && <p className="mt-2.5 line-clamp-3 text-[13px] leading-relaxed text-ink-500">{description}</p>}
            </div>
          </div>
          <div className="mb-3 rounded-xl border border-ink-100 bg-white p-1 divide-y divide-ink-50">
            <Row label="Images" value={`${images.length} image${images.length !== 1 ? "s" : ""}`} />
            <Row label="Video" value={video ? (videoDur != null ? `Yes (${Math.round(trim.end - trim.start)}s)` : "Yes") : "None"} />
            <Row label="Wholesale" value={wsOn ? `${wsMin}+ at ${cur}${wsPrice}` : "No"} />
            <Row label="Delivery size" value={dClass} />
            <Row label="Variants" value={variants.map((v) => [v.color, v.size].filter(Boolean).join(" ") || "Standard").join(", ")} />
          </div>
          <div className="rounded-xl border border-amber-200 bg-amber-100 p-3 text-xs font-semibold text-amber-900">
            ✨ Once confirmed, this product goes live immediately in your storefront.
          </div>
        </div>
      )}

      {cropQueue.length > 0 && (
        <ImageCropper key={cropQueue[0].name + cropQueue[0].size} file={cropQueue[0]}
          onCancel={() => setCropQueue((q) => q.slice(1))}
          onDone={(f) => { setImages((p) => [...p, f].slice(0, MAX_IMAGES)); setCropQueue((q) => q.slice(1)); }} />
      )}

      {error && <p className="mt-4 rounded-lg bg-red-50 p-3 text-sm text-red-600">{error}</p>}

      {/* bottom bar */}
      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-ink-100 bg-white p-4">
        <div className="mx-auto flex max-w-2xl gap-2.5">
          {step > 1 && (
            <button type="button" onClick={back} disabled={saving} className="rounded-xl border border-ink-100 px-5 py-3.5 font-extrabold text-ink-900">Back</button>
          )}
          <button type="button" onClick={step === last ? submit : next} disabled={saving}
            className="flex flex-1 items-center justify-center rounded-xl bg-brand-600 py-3.5 text-[15px] font-black text-white disabled:opacity-70">
            {saving ? (stage || `Saving… ${Math.round(progress * 100)}%`) : step === last ? "Publish Product ✓" : "Continue →"}
          </button>
        </div>
      </div>
    </div>
  );
}