"use client";
// components/VideoTrimmer.js — preview a chosen video and pick the part to keep (10 seconds to 2 minutes).
// It only reports the chosen start/end; the cut itself happens on the server after upload.
import { useEffect, useRef, useState } from "react";

export const MAX_CLIP = 120; // seconds
export const MIN_CLIP = 10;

const fmt = (s) => {
  const t = Math.max(0, Math.round(s));
  return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, "0")}`;
};

// file: the chosen video. duration: seconds (null if the browser could not read it).
// value: { start, end }. onChange({ start, end }).
export default function VideoTrimmer({ file, duration, value, onChange, onRemove }) {
  const ref = useRef(null);
  const [url, setUrl] = useState("");
  useEffect(() => {
    const u = URL.createObjectURL(file);
    setUrl(u);
    return () => URL.revokeObjectURL(u);
  }, [file]);

  const { start, end } = value;
  const long = duration != null && duration > MAX_CLIP;
  const kept = end - start;

  // play only the chosen part, and loop it
  const onTime = () => {
    const v = ref.current;
    if (v && duration != null && v.currentTime >= end - 0.05) { v.currentTime = start; if (!v.paused) v.play().catch(() => {}); }
  };
  const seek = (t) => { const v = ref.current; if (v) v.currentTime = t; };

  const setStart = (s) => {
    let e = end;
    if (e - s > MAX_CLIP) e = s + MAX_CLIP;               // never more than 2 minutes
    if (e - s < MIN_CLIP) e = Math.min(duration, s + MIN_CLIP);
    if (e - s < MIN_CLIP) s = Math.max(0, e - MIN_CLIP);
    onChange({ start: s, end: e });
    seek(s);
  };
  const setEnd = (e) => {
    let s = start;
    if (e - s > MAX_CLIP) s = e - MAX_CLIP;
    if (e - s < MIN_CLIP) s = Math.max(0, e - MIN_CLIP);
    if (e - s < MIN_CLIP) e = Math.min(duration, s + MIN_CLIP);
    onChange({ start: s, end: e });
    seek(Math.max(s, e - 3)); // jump to just before the end so you can see where it stops
  };

  return (
    <div className="rounded-2xl border border-brand-600 bg-white p-3">
      <div className="overflow-hidden rounded-xl bg-black">
        {url && (
          <video ref={ref} src={url} controls playsInline preload="metadata" className="aspect-video w-full object-contain"
            onLoadedMetadata={() => seek(start)} onTimeUpdate={onTime} />
        )}
      </div>

      <div className="mt-3 flex items-center justify-between gap-2">
        <span className="min-w-0 flex-1 truncate text-sm font-bold text-ink-900">{file.name || "Video"}</span>
        <button type="button" onClick={onRemove} className="text-sm font-bold text-red-500">Remove</button>
      </div>

      {duration == null ? (
        <p className="mt-2 text-xs text-ink-500">We couldn&apos;t read this video&apos;s length here. Only the first 2 minutes will be used.</p>
      ) : (
        <div className="mt-3 space-y-3">
          <p className="text-xs text-ink-500">
            {long ? "This video is longer than 2 minutes. Choose the part to keep." : "You can also cut the beginning or the end."}
            {" "}Video length {fmt(duration)}.
          </p>
          <label className="block text-xs font-bold text-ink-600">
            Start <span className="float-right font-extrabold text-brand-600">{fmt(start)}</span>
            <input type="range" min={0} max={Math.max(0, duration - MIN_CLIP)} step={0.5} value={Math.min(start, Math.max(0, duration - MIN_CLIP))}
              onChange={(e) => setStart(Number(e.target.value))} className="mt-1 w-full accent-brand-600" />
          </label>
          <label className="block text-xs font-bold text-ink-600">
            End <span className="float-right font-extrabold text-brand-600">{fmt(end)}</span>
            <input type="range" min={Math.min(MIN_CLIP, duration)} max={duration} step={0.5} value={end}
              onChange={(e) => setEnd(Number(e.target.value))} className="mt-1 w-full accent-brand-600" />
          </label>
          <p className={`rounded-lg px-3 py-2 text-xs font-bold ${kept > MAX_CLIP + 0.5 || kept < MIN_CLIP - 0.5 ? "bg-red-50 text-red-600" : "bg-brand-50 text-brand-700"}`}>
            Buyers will see {fmt(start)} to {fmt(end)} ({fmt(kept)}). Between 10 seconds and 2 minutes.
          </p>
        </div>
      )}
    </div>
  );
}