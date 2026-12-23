// أَعُوذُ بِاللَّهِ مِنَ الشَّيْطَانِ الرَّجِيمِ  (A'udhu billahi minash-shaytanir-rajim)
// بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ  (Bismillahir-Rahmanir-Rahim)

"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useAuth } from "@/context/AuthContext";
import { useSettings } from "@/context/SettingsContext";
import { useNotifications } from "@/context/NotificationContext";
import usePendingOrders from "@/hooks/usePendingOrders";
import { askLogin } from "./LoginPrompt";
import { HomeIcon, BagIcon, HeartIcon, UserIcon, PlusIcon } from "./icons";

// Reels tab icon (a play button in a rounded frame), same props as the other icons
function ReelsIcon({ size = 22, strokeWidth = 1.8 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="3" y="3" width="18" height="18" rx="4" />
      <path d="M10 8.5v7l6-3.5-6-3.5z" />
    </svg>
  );
}

export default function BottomNav() {
  const pathname = usePathname();
  const { user } = useAuth();
  const { t } = useSettings();
  const { notifications } = useNotifications();
  // vendors: orders waiting to be accepted (badge on the Orders tab)
  const pending = usePendingOrders(user?.role === "vendor" ? user.uid : null, notifications?.[0]?.id);

  const buyerTabs = [
    { href: "/", label: t.home, Icon: HomeIcon, exact: true },
    { href: "/orders", label: t.orders, Icon: BagIcon, login: "see your orders" },
    { href: "/reels", label: "WS", aria: "Window shopping", Icon: ReelsIcon }, // short name so it fits the bar
    { href: "/saved", label: t.saved, Icon: HeartIcon, login: "see your saved items" },
    { href: "/profile", label: t.profile, Icon: UserIcon, login: "see your profile" },
  ];

  const vendorTabs = [
    { href: "/vendor", label: t.home, Icon: HomeIcon, exact: true },
    { href: "/vendor/orders", label: t.orders, Icon: BagIcon, badge: pending },
    { href: "/vendor/products/new", label: t.add, Icon: PlusIcon, primary: true },
    { href: "/vendor/profile", label: t.profile, Icon: UserIcon },
  ];

  // guests see the buyer tabs: Home and WS open, the rest ask them to log in
  const tabs = user?.role === "vendor" ? vendorTabs : buyerTabs;

  const isActive = (tab) =>
    tab.exact ? pathname === tab.href : pathname.startsWith(tab.href);

  // Home tab while already on Home: first tap scrolls to the top, tapping again (at the top) reloads.
  const onTabClick = (e, tab, active) => {
    if (!user && tab.login) { e.preventDefault(); askLogin(tab.login); return; }
    if (!tab.exact || !active) return;
    e.preventDefault();
    if (window.scrollY > 40) window.scrollTo({ top: 0, behavior: "smooth" });
    else window.location.reload();
  };

  return (
    <nav className="fixed inset-x-0 bottom-0 z-40 border-t border-ink-100 bg-white/95 backdrop-blur shadow-nav md:hidden">
      <ul className={`safe-bottom grid ${tabs.length === 5 ? "grid-cols-5" : "grid-cols-4"} pt-2`}>
        {tabs.map((tab) => {
          const active = isActive(tab);
          const Icon = tab.Icon;

          if (tab.primary) {
            return (
              <li key={tab.href} className="flex justify-center">
                <Link
                  href={tab.href}
                  aria-label={tab.label}
                  className="-mt-6 grid h-[52px] w-[52px] place-items-center rounded-2xl bg-brand-600 text-white shadow-card transition active:scale-95"
                >
                  <Icon size={24} strokeWidth={2.1} />
                </Link>
              </li>
            );
          }

          return (
            <li key={tab.href}>
              <Link
                href={tab.href}
                aria-label={tab.aria}
                onClick={(e) => onTabClick(e, tab, active)}
                className={`flex flex-col items-center gap-1 pb-1.5 text-[11px] font-semibold transition ${
                  active ? "text-brand-600" : "text-ink-400"
                }`}
              >
                <span className="relative">
                  <Icon size={22} strokeWidth={active ? 2.2 : 1.8} />
                  {tab.badge > 0 && (
                    <span className="absolute -right-2.5 -top-1.5 grid h-4 min-w-[16px] place-items-center rounded-full border-2 border-white bg-rose-500 px-1 text-[10px] font-bold text-white">
                      {tab.badge > 99 ? "99+" : tab.badge}
                    </span>
                  )}
                </span>
                <span>{tab.label}</span>
                <span
                  className={`h-1 w-1 rounded-full transition ${
                    active ? "bg-brand-600" : "bg-transparent"
                  }`}
                />
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}