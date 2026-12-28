// أَعُوذُ بِاللَّهِ مِنَ الشَّيْطَانِ الرَّجِيمِ  (A'udhu billahi minash-shaytanir-rajim)
// بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ  (Bismillahir-Rahmanir-Rahim)

"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { doc, getDoc, updateDoc } from "firebase/firestore";
import { httpsCallable } from "firebase/functions";
import { auth, db, functions } from "@/lib/firebase";
import { normalizeUsername, usernameProblem } from "@/utils/username";
import { changePassword, changeEmail, hasPasswordLogin } from "@/lib/security";
import { regionOptions } from "@/utils/addresses";
import { normRegion } from "@/utils/location";
import { normalizePhone, isValidPhone } from "@/utils/phone";
import { getAuthError } from "@/lib/auth";
import { 
  ChevronLeftIcon, UserCircleIcon, MapPinIcon, PhoneIcon,
  LockIcon, MailIcon, CheckCircleIcon, AlertTriangleIcon, InfoIcon 
} from "@/components/icons";

const Msg = ({ m }) => 
  m ? (
    <div className={`flex items-center gap-2 rounded-xl p-3 text-sm font-semibold ${m.ok ? "bg-emerald-50 text-emerald-700" : "bg-rose-50 text-rose-700"}`}>
      {m.ok ? <CheckCircleIcon size={16} /> : <AlertTriangleIcon size={16} />}
      <span>{m.text}</span>
    </div>
  ) : null;

export default function VendorEditProfilePage() {
  const [form, setForm] = useState(null);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState(null);

  const [curPw, setCurPw] = useState("");
  const [newPw, setNewPw] = useState("");
  const [confPw, setConfPw] = useState("");
  const [newEmail, setNewEmail] = useState("");
  const [secBusy, setSecBusy] = useState(false);
  const [pwMsg, setPwMsg] = useState(null);
  const [emailMsg, setEmailMsg] = useState(null);
  const canSecure = hasPasswordLogin();
  const [username, setUsername] = useState("");
  const [savedUsername, setSavedUsername] = useState("");
  const [nextChange, setNextChange] = useState(null); // when the username can be changed again
  const [uBusy, setUBusy] = useState(false);
  const [uMsg, setUMsg] = useState(null);
  const [locBusy, setLocBusy] = useState(false);
  const [locMsg, setLocMsg] = useState(null);

  useEffect(() => {
    const uid = auth.currentUser?.uid;
    if (!uid) return;
    getDoc(doc(db, "users", uid)).then((s) => {
      const d = s.data() || {};
      const region = normRegion(d.region || "");
      setUsername(d.username || "");
      setSavedUsername(d.username || "");
      if (!d.username && d.role === "vendor") {
        // older vendor accounts: make a default username now (they can change it below)
        httpsCallable(functions, "ensureVendorUsername")()
          .then((r) => { setUsername(r.data.username); setSavedUsername(r.data.username); })
          .catch(() => {});
      }
      if (d.username && d.usernameChangedAt?.toMillis) {
        const next = d.usernameChangedAt.toMillis() + 30 * 86400000;
        if (next > Date.now()) setNextChange(new Date(next));
      }
      setForm({
        fullName: d.fullName || "",
        phone: d.phone || "",
        region: regionOptions.some((r) => r.key === region) ? region : "",
        city: d.city || "",
        address: d.address || "",
        latitude: d.latitude ?? null,
        longitude: d.longitude ?? null,
      });
    });
  }, []);

  // Detect the shop's city from the device location (nothing to type)
  const detectLocation = () => {
    setLocMsg(null);
    if (!navigator.geolocation) return setLocMsg({ text: "Your browser can't detect location." });
    setLocBusy(true);
    navigator.geolocation.getCurrentPosition(
      async ({ coords }) => {
        try {
          const { latitude, longitude } = coords;
          const res = await fetch(
            `https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${latitude}&longitude=${longitude}&localityLanguage=en`
          );
          if (!res.ok) throw new Error("lookup failed");
          const g = await res.json();
          const city = g.city || g.locality || "";
          if (!city) throw new Error("no city");
          const region = normRegion(g.principalSubdivision || "");
          setForm((f) => ({
            ...f,
            city,
            latitude,
            longitude,
            region: regionOptions.some((x) => x.key === region) ? region : f.region,
          }));
          setLocMsg({ ok: true, text: `Detected: ${city}${g.principalSubdivision ? ", " + g.principalSubdivision : ""}. Tap Save Changes to keep it.` });
        } catch {
          setLocMsg({ text: "Couldn't work out your city. Please try again." });
        } finally {
          setLocBusy(false);
        }
      },
      (err) => {
        setLocBusy(false);
        setLocMsg({ text: err.code === 1 ? "Location permission was denied. Allow location for this site and try again." : "Couldn't get your location. Please try again." });
      },
      { enableHighAccuracy: false, timeout: 15000, maximumAge: 60000 }
    );
  };

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const save = async (e) => {
    e.preventDefault();
    setMsg(null);
    if (!form.fullName.trim()) return setMsg({ text: "Name is required." });
    const phone = form.phone ? normalizePhone(form.phone) : "";
    if (phone && !isValidPhone(phone)) return setMsg({ text: "Enter a valid phone number." });
    setSaving(true);
    try {
      const regionName = regionOptions.find((r) => r.key === form.region)?.name || "";
      await updateDoc(doc(db, "users", auth.currentUser.uid), {
        fullName: form.fullName.trim(),
        phone,
        city: form.city.trim(),
        ...(form.latitude != null && form.longitude != null ? { latitude: form.latitude, longitude: form.longitude } : {}),
        region: form.region,
        ...(regionName ? { regionLabel: regionName } : {}),
        address: form.address.trim(),
      });
      setMsg({ ok: true, text: "Profile updated successfully." });
    } catch (err) {
      setMsg({ text: err.message || "Could not save." });
    } finally {
      setSaving(false);
    }
  };

  const saveUsername = async (e) => {
    e.preventDefault();
    setUMsg(null);
    const bad = usernameProblem(username);
    if (bad) return setUMsg({ text: bad });
    setUBusy(true);
    try {
      const name = normalizeUsername(username);
      await httpsCallable(functions, "setVendorUsername")({ username: name });
      setSavedUsername(name);
      setUsername(name);
      if (savedUsername) setNextChange(new Date(Date.now() + 30 * 86400000));
      setUMsg({ ok: true, text: `Your username is now @${name}.` });
    } catch (err) {
      setUMsg({ text: err?.message?.replace(/^.*?:\s*/, "") || "Could not save the username." });
    } finally {
      setUBusy(false);
    }
  };

  const doPassword = async (e) => {
    e.preventDefault();
    setPwMsg(null);
    if (newPw.length < 6) return setPwMsg({ text: "Password must be at least 6 characters." });
    if (newPw !== confPw) return setPwMsg({ text: "Passwords do not match." });
    setSecBusy(true);
    try {
      await changePassword(curPw, newPw);
      setPwMsg({ ok: true, text: "Password updated successfully." });
      setCurPw(""); setNewPw(""); setConfPw("");
    } catch (err) { 
      setPwMsg({ text: getAuthError?.(err) || err.message }); 
    } finally { 
      setSecBusy(false); 
    }
  };

  const doEmail = async (e) => {
    e.preventDefault();
    setEmailMsg(null);
    if (!newEmail.includes("@")) return setEmailMsg({ text: "Enter a valid email." });
    setSecBusy(true);
    try {
      await changeEmail(curPw, newEmail);
      setEmailMsg({ ok: true, text: `Verification link sent to ${newEmail}. The change applies once you open it.` });
      setNewEmail("");
    } catch (err) { 
      setEmailMsg({ text: getAuthError?.(err) || err.message }); 
    } finally { 
      setSecBusy(false); 
    }
  };

  if (!form) {
    return (
      <div className="container-page py-20 flex justify-center">
        <div className="w-8 h-8 border-4 border-brand-600 border-t-transparent rounded-full animate-spin"></div>
      </div>
    );
  }

  return (
    <div className="container-page max-w-2xl space-y-6 py-6 pb-24">
      {/* Header */}
      <div className="flex items-center gap-3">
        <Link href="/vendor/profile" className="grid h-9 w-9 place-items-center rounded-xl hover:bg-ink-100 transition">
          <ChevronLeftIcon size={20} />
        </Link>
        <h1 className="text-xl font-extrabold text-ink-900">Edit Profile & Security</h1>
      </div>

      {/* Username */}
      <form onSubmit={saveUsername} className="card space-y-4 p-6">
        <h2 className="border-b border-ink-100 pb-3 text-base font-bold text-ink-900">Username</h2>
        <div>
          <label className="mb-1.5 block text-xs font-bold text-ink-600">Your username</label>
          <div className="relative">
            <span className="absolute left-3 top-1/2 -translate-y-1/2 text-sm font-bold text-ink-400">@</span>
            <input
              className="input pl-8"
              placeholder="technova"
              value={username}
              onChange={(e) => setUsername(e.target.value.toLowerCase().replace(/\s/g, ""))}
              autoCapitalize="none"
              autoComplete="off"
              maxLength={21}
              disabled={!!nextChange}
            />
          </div>
          <p className="mt-1 text-[11px] text-ink-400">
            {nextChange
              ? `You can change it again on ${nextChange.toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" })}.`
              : "Letters, numbers, dots and underscores. It shows on downloaded photos and videos of your products. You can change it once every 30 days."}
          </p>
        </div>
        <Msg m={uMsg} />
        <button type="submit" className="btn-primary w-full py-3" disabled={uBusy || !!nextChange || !username.trim() || normalizeUsername(username) === savedUsername}>
          {uBusy ? "Saving..." : savedUsername ? "Change username" : "Save username"}
        </button>
      </form>

      {/* Personal Details Form */}
      <form onSubmit={save} className="card p-6 space-y-5">
        <h2 className="text-base font-bold text-ink-900 border-b border-ink-100 pb-3">Personal Details</h2>
        
        <div>
          <label className="mb-1.5 block text-xs font-bold text-ink-600">Business / Full Name</label>
          <div className="relative">
            <span className="absolute left-3 top-1/2 -translate-y-1/2 text-ink-400"><UserCircleIcon size={18} /></span>
            <input className="input pl-10" placeholder="Enter your business name" value={form.fullName} onChange={set("fullName")} />
          </div>
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-bold text-ink-600">Phone Number</label>
          <div className="relative">
            <span className="absolute left-3 top-1/2 -translate-y-1/2 text-ink-400"><PhoneIcon size={18} /></span>
            <input className="input pl-10" placeholder="e.g. 0241234567" value={form.phone} onChange={set("phone")} />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="mb-1.5 block text-xs font-bold text-ink-600">Region</label>
            <select className="input" value={form.region} onChange={set("region")}>
              <option value="">Select region</option>
              {regionOptions.map((r) => <option key={r.key} value={r.key}>{r.name}</option>)}
            </select>
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-bold text-ink-600">City (detected)</label>
            <div className="relative">
              <span className="absolute left-3 top-1/2 -translate-y-1/2 text-ink-400"><MapPinIcon size={18} /></span>
              <input className="input bg-ink-50 pl-10" placeholder="Not detected yet" value={form.city} readOnly />
            </div>
          </div>
        </div>

        <div>
          <button type="button" onClick={detectLocation} disabled={locBusy} className="btn-outline w-full py-2.5">
            {locBusy ? "Detecting..." : form.city ? "Detect again" : "Detect my location"}
          </button>
          <div className="mt-2"><Msg m={locMsg} /></div>
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-bold text-ink-600">Shop Address</label>
          <div className="relative">
            <span className="absolute left-3 top-1/2 -translate-y-1/2 text-ink-400"><MapPinIcon size={18} /></span>
            <input className="input pl-10" placeholder="Enter full shop address" value={form.address} onChange={set("address")} />
          </div>
        </div>

        <Msg m={msg} />
        
        <button type="submit" className="btn-primary w-full py-3" disabled={saving}>
          {saving ? "Saving..." : "Save Changes"}
        </button>
      </form>

      {/* Security Section */}
      <section className="card p-6 space-y-5">
        <h2 className="text-base font-bold text-ink-900 border-b border-ink-100 pb-3">Security</h2>
        
        {!canSecure ? (
          <div className="flex items-start gap-3 rounded-xl bg-blue-50 p-4 text-blue-700">
            <InfoIcon size={18} className="shrink-0 mt-0.5" />
            <p className="text-sm font-medium">You signed in with a social account. There is no password to change here.</p>
          </div>
        ) : (
          <>
            {/* Current Password (Shared) */}
            <div>
              <label className="mb-1.5 block text-xs font-bold text-ink-600">Current Password (Required for changes)</label>
              <div className="relative">
                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-ink-400"><LockIcon size={18} /></span>
                <input 
                  className="input pl-10" 
                  type="password" 
                  placeholder="Enter your current password" 
                  value={curPw} 
                  onChange={(e) => setCurPw(e.target.value)} 
                  autoComplete="current-password" 
                />
              </div>
            </div>

            {/* Change Password Form */}
            <form onSubmit={doPassword} className="space-y-4 border-t border-ink-100 pt-5">
              <h3 className="text-sm font-bold text-ink-900">Change Password</h3>
              
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="mb-1.5 block text-xs font-bold text-ink-600">New Password</label>
                  <input className="input" type="password" placeholder="Min 6 characters" value={newPw} onChange={(e) => setNewPw(e.target.value)} autoComplete="new-password" />
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-bold text-ink-600">Confirm New Password</label>
                  <input className="input" type="password" placeholder="Confirm new password" value={confPw} onChange={(e) => setConfPw(e.target.value)} autoComplete="new-password" />
                </div>
              </div>
              
              <Msg m={pwMsg} />
              <button className="btn-outline w-full py-2.5" disabled={secBusy || !curPw || !newPw || !confPw}>
                {secBusy ? "Updating..." : "Update Password"}
              </button>
            </form>

            {/* Change Email Form */}
            <form onSubmit={doEmail} className="space-y-4 border-t border-ink-100 pt-5">
              <h3 className="text-sm font-bold text-ink-900">Change Email</h3>
              
              <div>
                <label className="mb-1.5 block text-xs font-bold text-ink-600">New Email Address</label>
                <div className="relative">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-ink-400"><MailIcon size={18} /></span>
                  <input className="input pl-10" type="email" placeholder="new@example.com" value={newEmail} onChange={(e) => setNewEmail(e.target.value)} />
                </div>
              </div>
              
              <Msg m={emailMsg} />
              <button className="btn-outline w-full py-2.5" disabled={secBusy || !curPw || !newEmail}>
                {secBusy ? "Updating..." : "Update Email"}
              </button>
            </form>
          </>
        )}
      </section>
    </div>
  );
}