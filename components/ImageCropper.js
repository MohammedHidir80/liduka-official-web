// أَعُوذُ بِاللَّهِ مِنَ الشَّيْطَانِ الرَّجِيمِ  (A'udhu billahi minash-shaytanir-rajim)
// بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ  (Bismillahir-Rahmanir-Rahim)


"use client";
// components/ImageCropper.js — crop box for product photos. Same shape as the product card (4:3).
import { useEffect, useRef, useState } from "react";

export const CROP_RATIO = 4 / 3;
const OUT_W = 1200;

export default function ImageCropper({ file, onDone, onCancel }) {
  const boxRef = useRef(null);
  const drag = useRef(null);
  const [src, setSrc] = useState("");
  const [nat, setNat] = useState(null); // natural size
  const [box, setBox] = useState({ w: 0, h: 0 });
  const [zoom, setZoom] = useState(1);
  const [pos, setPos] = useState({ x: 0, y: 0 }); // image centre offset from the box centre
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const u = URL.createObjectURL(file);
    setSrc(u);
    const img = new Image();
    img.onload = () => setNat({ w: img.naturalWidth, h: img.naturalHeight });
    img.src = u;
    return () => URL.revokeObjectURL(u);
  }, [file]);

  useEffect(() => {
    const measure = () => { const w = boxRef.current?.clientWidth || 0; setBox({ w, h: w / CROP_RATIO }); };
    measure();
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  }, [nat]);

  // scale that makes the image just cover the box, times zoom
  const base = nat && box.w ? Math.max(box.w / nat.w, box.h / nat.h) : 1;
  const scale = base * zoom;
  const iw = nat ? nat.w * scale : 0, ih = nat ? nat.h * scale : 0;
  const clamp = (p) => ({
    x: Math.min(Math.max(p.x, -(iw - box.w) / 2), (iw - box.w) / 2),
    y: Math.min(Math.max(p.y, -(ih - box.h) / 2), (ih - box.h) / 2),
  });
  useEffect(() => { setPos((p) => clamp(p)); /* eslint-disable-next-line */ }, [zoom, box.w, nat]);

  const down = (e) => { e.currentTarget.setPointerCapture(e.pointerId); drag.current = { x: e.clientX, y: e.clientY, p: pos }; };
  const move = (e) => {
    if (!drag.current) return;
    setPos(clamp({ x: drag.current.p.x + e.clientX - drag.current.x, y: drag.current.p.y + e.clientY - drag.current.y }));
  };
  const up = () => { drag.current = null; };

  const save = () => {
    if (!nat || busy) return;
    setBusy(true);
    const img = new Image();
    img.onload = () => {
      // crop rectangle in the original image's pixels
      const sw = box.w / scale, sh = box.h / scale;
      const sx = (nat.w - sw) / 2 - pos.x / scale, sy = (nat.h - sh) / 2 - pos.y / scale;
      const w = Math.min(OUT_W, Math.round(sw)), h = Math.round(w / CROP_RATIO);
      const c = document.createElement("canvas");
      c.width = w; c.height = h;
      const ctx = c.getContext("2d");
      ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, w, h);
      ctx.drawImage(img, sx, sy, sw, sh, 0, 0, w, h);
      c.toBlob((blob) => {
        setBusy(false);
        if (!blob) return onCancel();
        const name = (file.name || "photo").replace(/\.[^.]+$/, "") + "-cropped.jpg";
        onDone(new File([blob], name, { type: "image/jpeg" }));
      }, "image/jpeg", 0.9);
    };
    img.src = src;
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 sm:items-center">
      <div className="w-full max-w-lg rounded-t-2xl bg-white p-4 sm:rounded-2xl">
        <p className="text-base font-extrabold text-ink-900">Crop your photo</p>
        <p className="mb-3 text-xs text-ink-500">This is how it will look on the product card. Drag to move, use the slider to zoom.</p>
        <div ref={boxRef} className="relative w-full touch-none select-none overflow-hidden rounded-xl bg-ink-100"
          style={{ height: box.h || undefined, aspectRatio: box.h ? undefined : "4 / 3" }}
          onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}>
          {src && nat && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={src} alt="" draggable={false}
              className="pointer-events-none absolute left-1/2 top-1/2 max-w-none"
              style={{ width: iw, height: ih, transform: `translate(calc(-50% + ${pos.x}px), calc(-50% + ${pos.y}px))` }} />
          )}
          {/* crop frame + thirds grid */}
          <div className="pointer-events-none absolute inset-0 border-2 border-white shadow-[inset_0_0_0_1px_rgba(0,0,0,.25)]">
            <div className="absolute inset-y-0 left-1/3 w-px bg-white/50" />
            <div className="absolute inset-y-0 left-2/3 w-px bg-white/50" />
            <div className="absolute inset-x-0 top-1/3 h-px bg-white/50" />
            <div className="absolute inset-x-0 top-2/3 h-px bg-white/50" />
          </div>
        </div>
        <input type="range" min="1" max="3" step="0.01" value={zoom} onChange={(e) => setZoom(parseFloat(e.target.value))}
          className="mt-3 w-full accent-brand-600" aria-label="Zoom" />
        <div className="mt-3 flex gap-2.5">
          <button type="button" onClick={onCancel} className="rounded-xl border border-ink-100 px-5 py-3 font-extrabold text-ink-900">Cancel</button>
          <button type="button" onClick={save} disabled={!nat || busy}
            className="flex-1 rounded-xl bg-brand-600 py-3 font-black text-white disabled:opacity-60">{busy ? "Saving…" : "Use this photo"}</button>
        </div>
      </div>
    </div>
  );
}