// أَعُوذُ بِاللَّهِ مِنَ الشَّيْطَانِ الرَّجِيمِ  (A'udhu billahi minash-shaytanir-rajim)
// بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ  (Bismillahir-Rahmanir-Rahim)

"use client";

// components/Maintenance.js — shown to everyone while settings/maintenance.enabled is true.
// To use your own picture instead of the drawn icon, put it in public/icons/ and set ICON_IMAGE (e.g. "/icons/maintenance.png").
const ICON_IMAGE = "";

function ToolsIcon() {
  return (
    <svg width="64" height="64" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {/* wrench */}
      <path d="M14.7 6.3a4 4 0 0 0 5 5l-9.4 9.4a2.1 2.1 0 0 1-3-3l9.4-9.4a4 4 0 0 0-2-2z" transform="translate(-1 -1)" />
      {/* spark */}
      <path d="M5 3v3M3.5 4.5h3M19 17v3M17.5 18.5h3" />
    </svg>
  );
}

export default function Maintenance({ message }) {
  return (
    <div className="grid min-h-dvh place-items-center bg-gradient-to-b from-brand-50 to-white px-6 text-center">
      <div className="w-full max-w-md">
        <div className="relative mx-auto mb-8 grid h-32 w-32 place-items-center">
          <span className="absolute inset-0 animate-pulse rounded-full bg-brand-100" />
          <span className="absolute inset-3 rounded-full bg-white shadow-card" />
          <span className="relative text-brand-600">
            {ICON_IMAGE ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={ICON_IMAGE} alt="" className="h-16 w-16 object-contain" />
            ) : (
              <ToolsIcon />
            )}
          </span>
        </div>

        <h1 className="mb-3 text-3xl font-extrabold text-ink-900">We'll Be Back Soon</h1>
        <p className="mx-auto max-w-sm break-words text-base leading-relaxed text-ink-500">
          {message || "We're currently improving Liduka and fixing a few issues. Please check back again shortly."}
        </p>

        <button onClick={() => window.location.reload()} className="btn-primary mt-8 px-8 py-3 text-sm">
          Try again
        </button>

        <p className="mt-12 text-2xl font-black italic tracking-tight text-ink-900">
          lidu<span className="text-[#1877F2]">ka</span>
        </p>
      </div>
    </div>
  );
}