// أَعُوذُ بِاللَّهِ مِنَ الشَّيْطَانِ الرَّجِيمِ  (A'udhu billahi minash-shaytanir-rajim)
// بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ  (Bismillahir-Rahmanir-Rahim)



"use client";

// components/Footer.js — site footer for the buyer pages. Hidden where it would get in the way
// (checkout, sign-in pages, the vendor area). Only links to pages that exist; edit LINKS to add more.
import { useState } from "react";
import Link from "next/link";
import { useAuth } from "@/context/AuthContext";

const SUPPORT = process.env.NEXT_PUBLIC_SUPPORT_EMAIL || "support@liduka.com";

const SHOP = [
  { href: "/", label: "Home" },
  { href: "/orders", label: "My orders" },
  { href: "/saved", label: "Saved" },
  { href: "/wallet", label: "Wallet" },
];
const VENDOR_LINKS = [
  { href: "/vendor", label: "Dashboard" },
  { href: "/vendor/orders", label: "Orders" },
  { href: "/vendor/coupons", label: "Coupons" },
  { href: "/vendor/profile", label: "Profile" },
];
const GUEST_LINKS = [
  { href: "/", label: "Home" },
  { href: "/login", label: "Buyer login" },
  { href: "/vendor/login", label: "Vendor login" },
];
const HELP = [
  { href: "/blog", label: "Blog" },
  { href: `mailto:${SUPPORT}`, label: "Contact support", external: true },
  { href: "/terms", label: "Terms & Privacy" },
];
// Social links. Icons are your own images in public/icons (facebook.png, instagram.png, tiktok.png, x.png).
// If an image is missing, the name is shown instead, so the link never looks broken.
const SOCIALS = [
  { name: "Facebook", href: "https://facebook.com/lidukaofficial", icon: "/icons/facebook.png" },
  { name: "Instagram", href: "https://www.instagram.com/lidukaofficial", icon: "/icons/instagram.png" },
  { name: "TikTok", href: "https://www.tiktok.com/@lidukaofficial", icon: "/icons/tiktok.png" },
  { name: "X", href: "https://x.com/lidukaofficial", icon: "/icons/x.png" },
];
const COUNTRIES = ["Ghana", "Nigeria", "Kenya", "South Africa"];

function Social({ name, href, icon }) {
  const [broken, setBroken] = useState(false);
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={`liduka on ${name}`}
      title={name}
      className={
        broken
          ? "rounded-full bg-white/10 px-3 py-1.5 text-xs font-bold text-white/80 transition hover:bg-white/20 hover:text-white"
          : "grid h-9 w-9 place-items-center rounded-full bg-white transition hover:scale-110"
      }
    >
      {broken ? name : <img src={icon} alt="" className="h-5 w-5 object-contain" onError={() => setBroken(true)} />}
    </a>
  );
}

function Col({ title, links }) {
  return (
    <div>
      <h3 className="mb-3 text-xs font-extrabold uppercase tracking-wider text-white/50">{title}</h3>
      <ul className="space-y-2">
        {links.map((l) => (
          <li key={l.label}>
            {l.external ? (
              <a href={l.href} className="text-sm font-medium text-white/70 transition hover:text-white">{l.label}</a>
            ) : (
              <Link href={l.href} className="text-sm font-medium text-white/70 transition hover:text-white">{l.label}</Link>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}

export default function Footer() {
  // Shown on every page. The first column follows who is looking: buyer, vendor or guest.
  const { user } = useAuth();
  const links = !user ? GUEST_LINKS : user.role === "vendor" ? VENDOR_LINKS : SHOP;
  const title = user?.role === "vendor" ? "Vendor" : "Shop";

  return (
    <footer className="mt-16 bg-ink-900 pb-24 pt-10 text-white md:pb-8">
      <div className="container-page">
        <div className="grid gap-8 sm:grid-cols-2 md:grid-cols-4">
          <div className="sm:col-span-2 md:col-span-2">
            <span className="text-[28px] font-black italic tracking-tight text-white">lidu<span className="text-[#1877F2]">ka</span></span>
            <p className="mt-3 max-w-sm text-sm leading-relaxed text-white/60">
              Buy and sell across Africa. Pay from your wallet, get your order from trusted vendors.
            </p>
            <div className="mt-4 flex flex-wrap gap-2">
              {COUNTRIES.map((c) => (
                <span key={c} className="rounded-full bg-white/10 px-3 py-1 text-xs font-semibold text-white/80">{c}</span>
              ))}
            </div>
          </div>
          <Col title={title} links={links} />
          <Col title="Help" links={HELP} />
        </div>

        <div className="mt-8 flex flex-col gap-2 border-t border-white/10 pt-5 text-xs text-white/50 sm:flex-row sm:items-center sm:justify-between">
          <p>© {new Date().getFullYear()} liduka. All rights reserved.</p>
          <div className="flex items-center gap-2.5">
            <span className="mr-1 text-white/50">Follow us</span>
            {SOCIALS.map((s) => (
              <Social key={s.name} {...s} />
            ))}
          </div>
        </div>
      </div>
    </footer>
  );
}