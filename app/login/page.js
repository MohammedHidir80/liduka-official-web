// أَعُوذُ بِاللَّهِ مِنَ الشَّيْطَانِ الرَّجِيمِ  (A'udhu billahi minash-shaytanir-rajim)
// بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ  (Bismillahir-Rahmanir-Rahim)

"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useAuth } from "@/context/AuthContext";
import { useSettings } from "@/context/SettingsContext";
import { getAuthError } from "@/lib/auth";
import { getUserLocation } from "@/utils/getUserLocation";
import {
  MailIcon, LockIcon, UserCircleIcon, EyeIcon, EyeOffIcon,
} from "@/components/icons";
import Logo from "@/components/logo";
import DetectedCountry from "@/components/DetectedCountry";
import AuthHero from "@/components/AuthHero";

const DIAL_CODES = [
  { code: "+233", label: "GH +233" },
  { code: "+234", label: "NG +234" },
  { code: "+254", label: "KE +254" },
  { code: "+225", label: "CI +225" },
  { code: "+228", label: "TG +228" },
  { code: "+27", label: "ZA +27" },
  { code: "+44", label: "GB +44" },
  { code: "+1", label: "US +1" },
];

// Passwords people use everywhere. Checked on the lower-cased password.
const COMMON = [
  "password", "password1", "password123", "12345678", "123456789", "1234567890", "qwerty123", "qwertyuiop",
  "iloveyou", "welcome1", "welcome123", "admin123", "letmein123", "abc12345", "liduka", "liduka123",
  "ghana123", "nigeria123", "kenya123", "football1", "11111111", "00000000", "asdfghjkl",
];

// Required rules block signup (Firebase also requires a symbol); length 12+ only raises the strength.
function checkPassword(pw, { email = "", name = "" } = {}) {
  const lower = pw.toLowerCase();
  const local = email.split("@")[0].toLowerCase();
  const first = name.trim().split(/\s+/)[0]?.toLowerCase() || "";
  const rules = [
    { id: "len", label: "At least 8 characters", ok: pw.length >= 8 },
    { id: "lower", label: "A lowercase letter", ok: /[a-z]/.test(pw) },
    { id: "upper", label: "An uppercase letter", ok: /[A-Z]/.test(pw) },
    { id: "num", label: "A number", ok: /\d/.test(pw) },
    { id: "sym", label: "A symbol (! @ # $ …)", ok: /[^A-Za-z0-9]/.test(pw) },
  ];
  const common = COMMON.some((c) => lower === c || (c.length >= 6 && lower.includes(c)));
  const personal = (local.length >= 4 && lower.includes(local)) || (first.length >= 4 && lower.includes(first));
  const requiredOk = rules.every((r) => r.ok) && !common && !personal;
  let score = rules.filter((r) => r.ok).length - 1; // 0..4
  if (pw.length >= 12) score += 1;
  if (common || personal) score = 0;
  const level = !pw ? 0 : !requiredOk ? Math.min(score, 1) : score >= 5 ? 4 : score >= 4 ? 3 : 2;
  return { rules, common, personal, requiredOk, level };
}
const STRENGTH = [
  null,
  { label: "Weak", bar: "bg-rose-500", text: "text-rose-600" },
  { label: "Fair", bar: "bg-amber-500", text: "text-amber-600" },
  { label: "Good", bar: "bg-lime-500", text: "text-lime-600" },
  { label: "Strong", bar: "bg-emerald-500", text: "text-emerald-600" },
];

export default function LoginPage() {
  const router = useRouter();
  const { user, ready, loginWithCredentials, loginWithGoogle, signup } = useAuth();
  const { t } = useSettings();

  const [isSignUp, setIsSignUp] = useState(false);
  const [loading, setLoading] = useState(false);
  const [googleBusy, setGoogleBusy] = useState(false);
  const [notice, setNotice] = useState(null); // { type, title, message }

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fullName, setFullName] = useState("");
  const [dialCode, setDialCode] = useState("+233");
  const [phone, setPhone] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [acceptedTnC, setAcceptedTnC] = useState(false);
  const [geo, setGeo] = useState("checking"); // country from the IP: checking | ok | unsupported | error

  const [showPw, setShowPw] = useState(false);
  const [showConfirmPw, setShowConfirmPw] = useState(false);

  // Already signed in as a buyer -> go home
  useEffect(() => {
    if (ready && user?.role === "buyer") router.replace("/");
  }, [ready, user, router]);

  const fail = (title, message) => {
    setNotice({ type: "error", title, message });
  };

  const pwCheck = checkPassword(password, { email, name: fullName });

  const handleAuth = async (e) => {
    e.preventDefault();
    setNotice(null);

    // Same validation order as mobile
    if (isSignUp) {
      if (!acceptedTnC) return fail("Terms Required", "Please accept Terms & Conditions to continue.");
      if (!fullName.trim() || !email.trim() || !password.trim() || !confirmPassword.trim())
        return fail("Missing Information", "Please fill out all fields.");
      if (password !== confirmPassword) return fail("Password Mismatch", "Passwords do not match.");
      if (!pwCheck.requiredOk)
        return fail(
          "Choose a stronger password",
          pwCheck.common
            ? "That password is too common. Pick something only you would know."
            : pwCheck.personal
              ? "Your password shouldn't contain your name or email."
              : "Use at least 8 characters with a lowercase letter, an uppercase letter, a number and a symbol (! @ # $ …)."
        );
      if (geo !== "ok") return fail("Country", geo === "unsupported" ? "Liduka isn't available in your country yet." : "We need to confirm your country first. Please wait or tap Retry.");
    } else if (!email.trim() || !password.trim()) {
      return fail("Missing Information", "Please enter your email and password.");
    }

    setLoading(true);

    try {
      if (isSignUp) {
        const userLocation = await getUserLocation();

        // Strip spaces and a leading 0 (0241234567 -> 241234567)
        const localPhone = phone.replace(/\D/g, "").replace(/^0+/, "");

        await signup({
          name: fullName,
          email,
          phone: localPhone ? `${dialCode}${localPhone}` : "",
          password,
          role: "buyer",
          userLocation,
        });

        router.replace(`/verify-email?email=${encodeURIComponent(email.trim())}`);
      } else {
        await loginWithCredentials(email, password, "buyer");
        router.replace("/");
      }
    } catch (err) {
      console.log("Auth Error:", err);
      if (err?.code === "auth/password-does-not-meet-requirements") {
        return fail("Choose a stronger password", "Use at least 8 characters with a lowercase letter, an uppercase letter, a number and a symbol (! @ # $ …).");
      }
      const { title, message } = getAuthError(err);
      fail(title, message);
    } finally {
      setLoading(false);
    }
  };

  const handleGoogle = async () => {
    setNotice(null);
    setGoogleBusy(true);
    try {
      await loginWithGoogle(await getUserLocation().catch(() => null));
      router.replace("/");
    } catch (err) {
      if (err?.code === "auth/popup-closed-by-user" || err?.code === "auth/cancelled-popup-request") return;
      console.log("Google sign-in error:", err);
      const { title, message } = getAuthError(err);
      fail(title, message);
    } finally {
      setGoogleBusy(false);
    }
  };

  const toggleMode = () => {
    setIsSignUp((v) => !v);
    setNotice(null);
  };

  return (
    <div className="min-h-dvh bg-ink-50">
      <AuthHero tagline="Buy and sell across Africa." sub="Shop from vendors in Ghana, Nigeria, Kenya and South Africa. Pay from your wallet in your own currency." />

      <div className="relative z-10 mx-auto -mt-12 w-full max-w-md px-4 pb-12">
        <div className="rounded-3xl bg-white p-6 shadow-card sm:p-8">
          <h2 className="mb-1 text-2xl font-extrabold text-ink-900">
            {isSignUp ? t.authTitleUp : t.authTitleIn}
          </h2>
          <p className="mb-6 text-sm text-ink-500">
            {isSignUp ? t.authSubUp : t.authSubIn}
          </p>

          {notice && (
            <div
              role="alert"
              className={`mb-4 rounded-xl border px-4 py-3 text-sm ${notice.type === "error"
                ? "border-rose-200 bg-rose-50 text-rose-700"
                : "border-emerald-200 bg-emerald-50 text-emerald-700"
                }`}
            >
              <p className="font-bold">{notice.title}</p>
              <p>{notice.message}</p>
            </div>
          )}

          <form onSubmit={handleAuth} className="space-y-4" noValidate>
            {isSignUp && <DetectedCountry onResult={setGeo} />}

            {/* Email */}
            <div className="relative">
              <span className="absolute left-3 top-1/2 -translate-y-1/2 text-ink-400"><MailIcon size={18} /></span>
              <input type="email" placeholder={t.email} value={email} onChange={(e) => setEmail(e.target.value)} className="input pl-10" autoComplete="email" />
            </div>

            {/* Full Name */}
            {isSignUp && (
              <div className="relative">
                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-ink-400"><UserCircleIcon size={18} /></span>
                <input type="text" placeholder={t.fullName} value={fullName} onChange={(e) => setFullName(e.target.value)} className="input pl-10" autoComplete="name" />
              </div>
            )}

            {/* Phone */}
            {isSignUp && (
              <div className="flex gap-2">
                <select value={dialCode} onChange={(e) => setDialCode(e.target.value)} className="input w-28 shrink-0 px-2" aria-label="Country code">
                  {DIAL_CODES.map((c) => (
                    <option key={c.code} value={c.code}>{c.label}</option>
                  ))}
                </select>
                <input type="tel" placeholder={t.phone} value={phone} onChange={(e) => setPhone(e.target.value)} className="input" autoComplete="tel-national" />
              </div>
            )}

            {/* Password */}
            <div className="relative">
              <span className="absolute left-3 top-1/2 -translate-y-1/2 text-ink-400"><LockIcon size={18} /></span>
              <input type={showPw ? "text" : "password"} placeholder={t.password} value={password} onChange={(e) => setPassword(e.target.value)} className="input pl-10 pr-10" autoComplete={isSignUp ? "new-password" : "current-password"} />
              <button type="button" onClick={() => setShowPw(!showPw)} className="absolute right-3 top-1/2 -translate-y-1/2 text-ink-400 hover:text-ink-600">
                {showPw ? <EyeOffIcon size={18} /> : <EyeIcon size={18} />}
              </button>
            </div>

            {/* Password strength (sign up) */}
            {isSignUp && password && (
              <div className="-mt-1">
                <div className="flex gap-1.5" aria-hidden="true">
                  {[1, 2, 3, 4].map((n) => (
                    <span key={n} className={`h-1.5 flex-1 rounded-full ${pwCheck.level >= n ? STRENGTH[pwCheck.level].bar : "bg-ink-100"}`} />
                  ))}
                </div>
                <p className={`mt-1 text-xs font-bold ${STRENGTH[pwCheck.level]?.text || "text-ink-400"}`}>
                  {STRENGTH[pwCheck.level]?.label || ""}
                </p>
                <ul className="mt-1 grid grid-cols-2 gap-x-3 gap-y-0.5 text-xs">
                  {pwCheck.rules.map((r) => (
                    <li key={r.id} className={r.ok ? "text-emerald-600" : "text-ink-400"}>
                      {r.ok ? "✓" : "○"} {r.label}
                    </li>
                  ))}
                </ul>
                {(pwCheck.common || pwCheck.personal) && (
                  <p className="mt-1 text-xs font-semibold text-rose-600">
                    {pwCheck.common ? "That password is too common." : "Avoid your name or email in your password."}
                  </p>
                )}
              </div>
            )}

            {/* Confirm Password */}
            {isSignUp && (
              <div className="relative">
                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-ink-400"><LockIcon size={18} /></span>
                <input type={showConfirmPw ? "text" : "password"} placeholder={t.confirmPassword} value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} className="input pl-10 pr-10" autoComplete="new-password" />
                <button type="button" onClick={() => setShowConfirmPw(!showConfirmPw)} className="absolute right-3 top-1/2 -translate-y-1/2 text-ink-400 hover:text-ink-600">
                  {showConfirmPw ? <EyeOffIcon size={18} /> : <EyeIcon size={18} />}
                </button>
              </div>
            )}

            {/* Terms */}
            {isSignUp && (
              <label className="flex items-start gap-2 cursor-pointer mt-2">
                <input type="checkbox" checked={acceptedTnC} onChange={(e) => setAcceptedTnC(e.target.checked)} className="mt-1 h-4 w-4 rounded border-ink-300 text-brand-600 focus:ring-brand-500" />
                <span className="text-xs text-ink-600 leading-tight">{t.termsText}</span>
              </label>
            )}
            {isSignUp && (
              <p className="text-xs text-ink-500">
                We'll ask for your location to show you products near you.
              </p>
            )}

            {/* Submit */}
            <button type="submit" disabled={loading} className="btn-primary w-full py-3.5 mt-2">
              {loading
                ? (isSignUp ? "Creating Account..." : "Signing In...")
                : (isSignUp ? t.signUpBtn : t.signInBtn)}
            </button>
          </form>

          {/* Google */}
          <div className="my-5 flex items-center gap-3 text-xs font-semibold text-ink-400">
            <span className="h-px flex-1 bg-ink-100" /> or <span className="h-px flex-1 bg-ink-100" />
          </div>
          <button type="button" onClick={handleGoogle} disabled={googleBusy || loading} className="btn-outline flex w-full items-center justify-center gap-2.5 py-3">
            <img src="/icons/google.png" alt="" className="h-5 w-5 object-contain" />
            {googleBusy ? "Opening Google..." : "Continue with Google"}
          </button>
          <p className="mt-2 text-center text-[11px] text-ink-400">
            Buyers only. We'll use your country to set your currency.
          </p>

          {/* Forgot password (sign in only) */}
          {!isSignUp && (
            <div className="mt-4 text-center">
              <Link href="/forgot-password" className="text-sm font-medium text-brand-600 hover:underline">
                {t.forgotPassword}
              </Link>
            </div>
          )}

          {/* Toggle mode */}
          <div className="mt-6 text-center text-sm">
            <span className="text-ink-500">{isSignUp ? t.hasAccount : t.noAccount} </span>
            <button type="button" onClick={toggleMode} className="font-bold text-brand-600 hover:underline">
              {isSignUp ? t.signInBtn : t.signUpBtn}
            </button>
          </div>
        </div>

        {/* Vendor link */}
        <div className="mt-8 text-center text-sm">
          <span className="text-ink-500">{t.vendorPrompt} </span>
          <Link href="/vendor/login" className="font-bold text-brand-600 hover:underline">
            {t.vendorLink}
          </Link>
        </div>
      </div>
    </div>
  );
}