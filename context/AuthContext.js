// أَعُوذُ بِاللَّهِ مِنَ الشَّيْطَانِ الرَّجِيمِ  (A'udhu billahi minash-shaytanir-rajim)
// بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ  (Bismillahir-Rahmanir-Rahim)

"use client";
 
import {
  createContext,
  useContext,
  useEffect,
  useState,
  useCallback,
} from "react";
import { onAuthStateChanged, reload } from "firebase/auth";
import { doc, onSnapshot, updateDoc, serverTimestamp } from "firebase/firestore";
import { auth, db } from "@/lib/firebase";
import {
  signUp,
  signIn,
  signInWithGoogle,
  logOut,
  resendVerification,
 
} from "@/lib/auth";

const AuthContext = createContext(null);
let lastTouch = { uid: null, at: 0 }; // when 'last seen' was last written (module level, survives re-renders)

function hueFromString(s = "") {
  let h = 0;
  for (const c of s) h = (h * 31 + c.charCodeAt(0)) % 360;
  return h;
}

// Firestore profile -> the user object the web app already expects.
// Mobile field names (uid, fullName) AND old web names (id, name) both exist.
function toAppUser(fbUser, profile) {
  const created = profile.createdAt?.toDate?.();
  return {
    ...profile,
    uid: fbUser.uid,
    id: fbUser.uid,
    fullName: profile.fullName || "",
    name: profile.fullName || fbUser.email,
    email: profile.email || fbUser.email,
    role: profile.role,
    vendorId: profile.role === "vendor" ? fbUser.uid : undefined,
    emailVerified: fbUser.emailVerified,
    hue: hueFromString(fbUser.uid),
    joined: created
      ? created.toLocaleDateString("en-US", { month: "long", year: "numeric" })
      : "",
  };
}

export function AuthProvider({ children }) {
  const [fbUser, setFbUser] = useState(null);
  const [verified, setVerified] = useState(false);
  const [authChecked, setAuthChecked] = useState(false);
  const [user, setUser] = useState(null);
  const [profileUid, setProfileUid] = useState(null); // uid whose profile has finished loading
  const [giveUp, setGiveUp] = useState(false); // safety: never keep the splash up forever

  // If Firebase auth or the profile listener never answers (blocked network, in-app browser, slow connection),
  // stop waiting after 8s and show the app. The listeners keep running and fill in the user when they answer.
  useEffect(() => {
    const t = setTimeout(() => setGiveUp(true), 8000);
    return () => clearTimeout(t);
  }, []);

  // 1) Firebase auth session
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (u) => {
      setFbUser(u);
      setVerified(!!u?.emailVerified);
      setAuthChecked(true);
    });
    return () => unsub();
  }, []);

  // 2) Live users/{uid} profile (only for verified accounts, like mobile)
  useEffect(() => {
    if (!fbUser || !verified) {
      setUser(null);
      setProfileUid(null);
      return;
    }

    const unsub = onSnapshot(
      doc(db, "users", fbUser.uid),
      (snap) => {
        setUser(snap.exists() ? toAppUser(fbUser, snap.data()) : null);
        setProfileUid(fbUser.uid);
      },
      (err) => {
        console.error("Profile snapshot error:", err.code, err.message);
        setUser(null);
        setProfileUid(fbUser.uid);
      }
    );
    return () => unsub();
  }, [fbUser, verified]);

  // "Last seen": when a verified person opens the site or comes back to the tab (at most once every 10 minutes)
  useEffect(() => {
    if (!fbUser || !verified) return;
    const uid = fbUser.uid;
    const touch = () => {
      const now = Date.now();
      if (lastTouch.uid === uid && now - lastTouch.at < 10 * 60 * 1000) return;
      lastTouch = { uid, at: now };
      updateDoc(doc(db, "users", uid), { lastActive: serverTimestamp() }).catch(() => {});
    };
    touch();
    const onVisible = () => { if (document.visibilityState === "visible") touch(); };
    document.addEventListener("visibilitychange", onVisible);
    return () => document.removeEventListener("visibilitychange", onVisible);
  }, [fbUser, verified]);

  // Not ready until auth is checked AND (no verified user, or their profile has loaded)
  const ready =
    giveUp || (authChecked && (!fbUser || !verified || profileUid === fbUser.uid));

  // Call after the user clicks the email link and returns to the site
  const refreshUser = useCallback(async () => {
    const current = auth.currentUser;
    if (!current) return false;
    await reload(current);
    setVerified(current.emailVerified);
    return current.emailVerified;
  }, []);

  const signup = useCallback(
  ({ name, email, phone, password, role = "buyer", userLocation, inviteCode, username }) =>
    signUp({ fullName: name, email, phone, password, role, userLocation, inviteCode, username }),
  []
);

  const loginWithCredentials = useCallback(
    (email, password, role = "buyer") => signIn(email, password, role),
    []
  );

  const loginWithGoogle = useCallback((userLocation) => signInWithGoogle(userLocation), []);

  const logout = useCallback(() => logOut(), []);

  // Writes to Firestore; the snapshot listener updates `user` automatically
  const updateUser = useCallback(async (patch) => {
    const current = auth.currentUser;
    if (!current) return;
    // never let the client change these
    const { id, uid, role, walletId, name, ...rest } = patch;
    const data = name !== undefined ? { ...rest, fullName: name } : rest;
    await updateDoc(doc(db, "users", current.uid), data);
  }, []);

  const value = {
    user,
    firebaseUser: fbUser,
    ready,
    awaitingVerification: !!fbUser && !verified,
    isVendor: user?.role === "vendor",
    isBuyer: user?.role === "buyer",
    signup,
    loginWithCredentials,
    loginWithGoogle,
    resendVerification,
    refreshUser,
    forceLogin: refreshUser, // old name, kept so nothing crashes
    logout,
    updateUser,
    accounts: [], 
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside AuthProvider");
  return ctx;
}