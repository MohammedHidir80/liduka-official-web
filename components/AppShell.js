// أَعُوذُ بِاللَّهِ مِنَ الشَّيْطَانِ الرَّجِيمِ  (A'udhu billahi minash-shaytanir-rajim)
// بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ  (Bismillahir-Rahmanir-Rahim)


"use client";

import { useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { useAuth } from "@/context/AuthContext";
import TopBar from "./TopBar";
import BottomNav from "./BottomNav";
import Logo from "./logo";
import Footer from "./Footer";
import Maintenance from "./Maintenance";
import AccountBlocked from "./AccountBlocked";
import useMaintenance from "@/hooks/useMaintenance";
import { blockInfo } from "@/utils/accountStatus";
import LoginPrompt, { AFTER_LOGIN_KEY } from "./LoginPrompt";
import BroadcastPopup from "./BroadcastPopup";
import { signOut } from "firebase/auth";
import { auth } from "@/lib/firebase";

// Staff accounts belong in the admin dashboard, never on the shop
const STAFF_ROLES = ["admin", "superadmin", "super_admin", "moderator"];
const isStaff = (u) => STAFF_ROLES.includes(String(u?.role || "").toLowerCase().replace(/[\s-]+/g, "_"));

// Login-type pages: logged-in users get sent away from these
const AUTH_ROUTES = [
  "/login",
  "/vendor/login",
  "/verify-email",
  "/vendor/verify-email",
  "/forgot-password",
  "/vendor/forgot-password",
];

// Readable by anyone, logged in or not, with no shell and no redirects

const PUBLIC_ROUTES = ["/terms", "/auth/action"];

// Guests can look around here (inside the normal shell). Login is only asked when they interact: cart, buy, save, follow.
// Home ("/") is open to guests too (handled in AppShell below).
const GUEST_ROUTES = ["/products", "/vendors", "/blog", "/reels"];

// Logged-in pages both roles may open (adjust to your routes)
const SHARED_ROUTES = ["/customer-service", "/notifications", "/blog", "/reels"];

const isUnder = (path, base) => path === base || path.startsWith(base + "/");

function Splash() {
  const [slow, setSlow] = useState(false);
  // If the splash stays up for 6s, tell the visitor and let them retry instead of waiting forever
  useEffect(() => {
    const t = setTimeout(() => setSlow(true), 6000);
    return () => clearTimeout(t);
  }, []);

  return (
    <div className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-white">
      <div className="animate-pulse">
        <Logo size="text-5xl" />
      </div>
      <div className="mt-4 flex gap-1.5">
        <span className="h-2 w-2 animate-bounce rounded-full bg-brand-500" style={{ animationDelay: "0ms" }} />
        <span className="h-2 w-2 animate-bounce rounded-full bg-brand-500" style={{ animationDelay: "150ms" }} />
        <span className="h-2 w-2 animate-bounce rounded-full bg-brand-500" style={{ animationDelay: "300ms" }} />
      </div>
      {slow && (
        <div className="mt-6 px-6 text-center">
          <p className="text-sm font-semibold text-ink-500">Taking longer than usual. Check your internet connection.</p>
          <button onClick={() => window.location.reload()} className="btn-outline mt-3 px-5 py-2 text-sm">
            Reload
          </button>
        </div>
      )}
    </div>
  );
}

// a page without the top bar and bottom nav (login, terms) still gets the footer
function PlainPage({ children }) {
  return (
    <div className="flex min-h-dvh flex-col">
      <div className="flex-1">{children}</div>
      <Footer />
    </div>
  );
}

export default function AppShell({ children }) {
  const { user, ready } = useAuth();
  const maint = useMaintenance(user?.uid);
  const pathname = usePathname();
  const router = useRouter();

  const staff = ready && isStaff(user);
  useEffect(() => {
    if (staff) signOut(auth).catch(() => {}); // end the session straight away
  }, [staff]);

  const isAuthRoute = AUTH_ROUTES.includes(pathname);
  const isPublicRoute = PUBLIC_ROUTES.some((p) => isUnder(pathname, p));
  const isSharedRoute = SHARED_ROUTES.some((p) => isUnder(pathname, p));
  const isGuestRoute = pathname === "/" || GUEST_ROUTES.some((p) => isUnder(pathname, p)); // "/" = Home: guests can look at products
  const isVendorArea = isUnder(pathname, "/vendor");

  // Decided during render, so a wrong-role page never mounts
  let redirectTo = null;
  if (ready && !isPublicRoute) {
    if (!user && !isAuthRoute && !isGuestRoute) {
      redirectTo = isVendorArea ? "/vendor/login" : "/login";
    } else if (user && isAuthRoute) {
      // a guest who tapped "log in" from a product or store goes straight back to it
      let back = null;
      try { back = sessionStorage.getItem(AFTER_LOGIN_KEY); } catch {}
      redirectTo = user.role === "vendor" ? "/vendor" : back && back.startsWith("/") && !back.startsWith("//") ? back : "/";
    } else if (user && !isSharedRoute) {
      if (user.role === "vendor" && !isVendorArea) redirectTo = "/vendor";
      else if (user.role !== "vendor" && isVendorArea) redirectTo = "/";
    }
  }

  useEffect(() => {
    if (redirectTo) router.replace(redirectTo);
  }, [redirectTo, router]);

  // once the user has landed on a normal page, forget where they came from
  useEffect(() => {
    if (user && !isAuthRoute) { try { sessionStorage.removeItem(AFTER_LOGIN_KEY); } catch {} }
  }, [user, isAuthRoute]);

  // After a new deploy, a phone holding the old page asks for files that no longer exist.
  // Reload once so it picks up the new version (guarded so it can never loop).
  useEffect(() => {
    const onErr = (e) => {
      const msg = String(e?.message || e?.reason?.message || "");
      if (/ChunkLoadError|Loading chunk|Failed to fetch dynamically imported module/i.test(msg)) {
        try {
          if (sessionStorage.getItem("chunk-reload")) return;
          sessionStorage.setItem("chunk-reload", "1");
        } catch {}
        window.location.reload();
      }
    };
    window.addEventListener("error", onErr);
    window.addEventListener("unhandledrejection", onErr);
    return () => {
      window.removeEventListener("error", onErr);
      window.removeEventListener("unhandledrejection", onErr);
    };
  }, []);

  if (staff) {
    return (
      <div className="grid min-h-dvh place-items-center bg-white p-6 text-center">
        <div className="max-w-sm">
          <h1 className="text-lg font-extrabold text-ink-900">Admin accounts can't use liduka</h1>
          <p className="mt-2 text-sm text-ink-600">
            This is a staff account. You have been signed out. Please use the admin dashboard, or sign in with a customer or vendor account.
          </p>
          <button onClick={() => (window.location.href = "/login")} className="btn-primary mt-5">
            Back to login
          </button>
        </div>
      </div>
    );
  }

  // Maintenance first (it covers everything), then suspended or banned accounts
  if (maint.active) return <Maintenance message={maint.message} />;
  const blocked = ready && user ? blockInfo(user) : null;
  if (blocked) return <AccountBlocked info={blocked} />;

  // terms etc. never wait for sign-in. The footer is on every page.
  if (isPublicRoute) return <PlainPage>{children}</PlainPage>;
  if (!ready) return <Splash />;
  if (redirectTo) return <Splash />;
  if (isAuthRoute) return <PlainPage>{children}</PlainPage>;

  return (
    <div className="flex min-h-dvh flex-col">
      <TopBar />
      <main className="flex-1 pb-24 md:pb-10">{children}</main>
      <Footer />
      <BottomNav />
      <LoginPrompt />
      <BroadcastPopup />
    </div>
  );
}