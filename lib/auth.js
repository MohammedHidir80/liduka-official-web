// أَعُوذُ بِاللَّهِ مِنَ الشَّيْطَانِ الرَّجِيمِ  (A'udhu billahi minash-shaytanir-rajim)
// بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ  (Bismillahir-Rahmanir-Rahim)


// lib/auth.js
import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  sendEmailVerification,
  sendPasswordResetEmail,
  reload,
  signOut,
  deleteUser,
  GoogleAuthProvider,
  signInWithPopup,
} from "firebase/auth";
import {
  doc,
  setDoc,
  getDoc,
  updateDoc,
  deleteDoc,
  serverTimestamp,
} from "firebase/firestore";
import { httpsCallable } from "firebase/functions";
import { auth, db, functions } from "./firebase";

const call = (name) => httpsCallable(functions, name)().then((r) => r.data);
const coded = (code, message) => Object.assign(new Error(message), { code });

// Same wallet doc as mobile: wallets/{uid}
async function createWalletForUser(uid, role) {
  if (!uid || typeof uid !== "string") throw new Error("Invalid UID");
  if (role !== "buyer" && role !== "vendor") throw new Error("Invalid role value");

  await setDoc(doc(db, "wallets", uid), {
    userId: uid,
    balance: 0,
    type: role,
    createdAt: serverTimestamp(),
  });
}

// Sign up. The ACCOUNT is created on the server (registerAccount): it detects the country from the IP, checks the
// vendor invite, and writes the profile and wallet. The browser never writes those, so the Firestore rules can stay strict.
export async function signUp({
  email,
  password,
  fullName,
  phone = "",
  role = "buyer",
  userLocation = null,
  inviteCode = "",
  username = "",
}) {
  try {
    await httpsCallable(functions, "registerAccount")({
      role,
      email: email.trim(),
      password,
      fullName: fullName.trim(),
      phone,
      inviteCode: String(inviteCode || "").trim(),
      username: String(username || "").trim(), // vendors only: the server reserves it
      location: userLocation || null,
    });
  } catch (e) {
    const code = String(e?.code || "");
    const msg = e?.message || "Could not create the account. Please try again.";
    if (code.includes("already-exists")) throw coded("auth/email-already-in-use", msg);
    if (/isn't available in your country/i.test(msg)) throw coded("app/country-unsupported", msg);
    if (/couldn't detect your country/i.test(msg)) throw coded("app/country-unavailable", msg);
    if (code.includes("not-found") && /invit/i.test(msg)) throw coded("app/invite-invalid", msg);
    if (/already been used/i.test(msg)) throw coded("app/invite-used", msg);
    if (/username/i.test(msg)) throw coded("app/username-invalid", msg);
    throw coded("app/register-failed", msg);
  }

  // The account exists now: sign in and send the verification email
  const cred = await signInWithEmailAndPassword(auth, email.trim(), password);
  await sendEmailVerification(cred.user);
  return cred.user;
}

// Buyer sign-in / sign-up with Google. A new Google user gets their profile and wallet from the server (registerGoogleAccount).
export async function signInWithGoogle(userLocation = null) {
  const cred = await signInWithPopup(auth, new GoogleAuthProvider());
  const user = cred.user;
  let snap = await getDoc(doc(db, "users", user.uid));

  if (!snap.exists()) {
    try {
      await httpsCallable(functions, "registerGoogleAccount")({ location: userLocation || null });
    } catch (e) {
      await deleteUser(user).catch(() => signOut(auth)); // no half-made login without a profile
      const msg = e?.message || "Could not create the account. Please try again.";
      if (/isn't available in your country/i.test(msg)) throw coded("app/country-unsupported", msg);
      if (/couldn't detect your country/i.test(msg)) throw coded("app/country-unavailable", msg);
      throw coded("app/register-failed", msg);
    }
    snap = await getDoc(doc(db, "users", user.uid));
  }

  if (!snap.exists() || snap.data().role !== "buyer") {
    await signOut(auth);
    throw coded("app/wrong-role", "This is not a buyer account.");
  }
  await updateDoc(doc(db, "users", user.uid), { lastActive: serverTimestamp() }).catch(() => {});
  if (!snap.data().countryCode) call("claimCountry").catch(() => {});
  return { user, profile: snap.data() };
}

// Sign in with the same checks as mobile, but signs out on wrong role
export async function signIn(email, password, expectedRole = "buyer") {
  const cred = await signInWithEmailAndPassword(auth, email.trim(), password);
  const user = cred.user;

  await reload(user);

  if (!user.emailVerified) {
    const err = new Error("Please check your email and verify your account.");
    err.code = "app/email-not-verified";
    throw err;
  }

  const snap = await getDoc(doc(db, "users", user.uid));

  if (!snap.exists() || snap.data().role !== expectedRole) {
    await signOut(auth); // mobile doesn't do this; web should
    const err = new Error(`This is not a ${expectedRole} account.`);
    err.code = "app/wrong-role";
    throw err;
  }

  await updateDoc(doc(db, "users", user.uid), { lastActive: serverTimestamp() });
  if (!snap.data().countryCode) call("claimCountry").catch(() => {}); // older accounts, or a signup that was cut short

  return { user, profile: snap.data() };
}

export function logOut() {
  return signOut(auth);
}

export async function resendVerification() {
  if (!auth.currentUser) throw new Error("No signed-in user.");
  await sendEmailVerification(auth.currentUser);
}

export function sendResetEmail(email) {
  return sendPasswordResetEmail(auth, email.trim());
}

// Same toast titles/messages as mobile, plus the modern error codes
export function getAuthError(error) {
  switch (error?.code) {
    case "auth/user-not-found":
      return { title: "User Not Found", message: "No account exists with that email." };
    case "auth/wrong-password":
      return { title: "Incorrect Password", message: "Please check your password." };
    case "auth/invalid-credential":
      return { title: "Login Failed", message: "Incorrect email or password." };
    case "auth/invalid-email":
      return { title: "Invalid Email", message: "Please enter a valid email address." };
    case "auth/email-already-in-use":
      return { title: "Email Already In Use", message: "Try signing in instead." };
    case "auth/weak-password":
      return { title: "Weak Password", message: "Use at least 6 characters." };
    case "auth/too-many-requests":
      return { title: "Too Many Attempts", message: "Please wait a moment and try again." };
    case "auth/network-request-failed":
      return { title: "Network Error", message: "Check your connection and try again." };
    case "app/email-not-verified":
      return { title: "Email not verified", message: "Please check your email and verify your account." };
    case "app/country-unsupported":
      return { title: "Not available yet", message: "Liduka isn't available in your country yet." };
    case "app/country-unavailable":
      return { title: "Couldn't detect your country", message: "Check your connection and try again." };
    case "auth/popup-blocked":
      return { title: "Pop-up blocked", message: "Allow pop-ups for this site, then try again." };
    case "auth/account-exists-with-different-credential":
      return { title: "Use your password", message: "This email already has an account. Sign in with your email and password." };
    case "app/username-invalid":
      return { title: "Check your username", message: error.message };
    case "app/register-failed":
      return { title: "Couldn't create account", message: error.message };
    case "app/wrong-role":
      return { title: "Access Denied", message: error.message };
    default:
      return { title: "Authentication Failed", message: error?.message || "Something went wrong." };
    case "app/invite-invalid":
      return { title: "Invalid Invite Code", message: "This invite code does not exist." };
    case "app/invite-used":
      return { title: "Code Already Used", message: "This invite code has already been used." };
  }
}