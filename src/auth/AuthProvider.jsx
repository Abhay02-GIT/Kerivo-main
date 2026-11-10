import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import {
  GoogleAuthProvider,
  OAuthProvider,
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut as fbSignOut,
  updateProfile,
} from "firebase/auth";
import { auth, authConfigured } from "../lib/firebase";

const AuthContext = createContext(null);

/** Plain-language messages for the Firebase errors a visitor can hit. */
const MESSAGES = {
  "auth/invalid-credential": "That email and password don't match. Please try again.",
  "auth/wrong-password": "That email and password don't match. Please try again.",
  "auth/user-not-found": "There's no account with that email. Create one instead?",
  "auth/invalid-email": "Please enter a valid email address.",
  "auth/email-already-in-use": "An account with this email already exists. Sign in instead.",
  "auth/weak-password": "Please choose a password with at least 8 characters.",
  "auth/too-many-requests": "Too many attempts. Please wait a minute and try again.",
  "auth/network-request-failed": "Couldn't reach the sign-in service. Check your connection.",
  "auth/popup-blocked": "Your browser blocked the sign-in window. Allow pop-ups for this site and try again.",
  "auth/popup-closed-by-user": "",
  "auth/cancelled-popup-request": "",
  "auth/account-exists-with-different-credential":
    "This email is already registered with a different sign-in method. Use that method instead.",
  "auth/operation-not-allowed": "This sign-in method isn't switched on yet. Please use another one.",
  "auth/unauthorized-domain": "Sign-in isn't allowed from this web address yet.",
};

export function authErrorMessage(err) {
  if (err?.code && err.code in MESSAGES) return MESSAGES[err.code];
  return err?.message || "Something went wrong. Please try again.";
}

export function AuthProvider({ children }) {
  // undefined = still finding out, null = signed out, object = signed in
  const [user, setUser] = useState(authConfigured ? undefined : null);
  const [version, setVersion] = useState(0); // bumps after reload() so emailVerified re-renders

  useEffect(() => {
    if (!auth) return undefined;
    return onAuthStateChanged(auth, (u) => setUser(u));
  }, []);

  const withPopup = useCallback(async (provider) => {
    provider.setCustomParameters({ prompt: "select_account" });
    await signInWithPopup(auth, provider);
  }, []);

  const signInWithGoogle = useCallback(() => withPopup(new GoogleAuthProvider()), [withPopup]);
  const signInWithMicrosoft = useCallback(() => withPopup(new OAuthProvider("microsoft.com")), [withPopup]);

  const signInWithEmail = useCallback((email, password) => signInWithEmailAndPassword(auth, email.trim(), password), []);

  const signUpWithEmail = useCallback(async (name, email, password) => {
    const { user: created } = await createUserWithEmailAndPassword(auth, email.trim(), password);
    if (name.trim()) await updateProfile(created, { displayName: name.trim() });
    await sendEmailVerification(created);
  }, []);

  const resetPassword = useCallback((email) => sendPasswordResetEmail(auth, email.trim()), []);

  const resendVerification = useCallback(async () => {
    if (auth?.currentUser) await sendEmailVerification(auth.currentUser);
  }, []);

  /** Re-reads the account (e.g. after the visitor clicks the verify link) and refreshes their token. */
  const refresh = useCallback(async () => {
    const current = auth?.currentUser;
    if (!current) return;
    await current.reload();
    await current.getIdToken(true);
    setVersion((v) => v + 1);
  }, []);

  const signOut = useCallback(() => (auth ? fbSignOut(auth) : undefined), []);

  const value = useMemo(
    () => ({
      user: user ?? null,
      version,
      loading: user === undefined,
      configured: authConfigured,
      signInWithGoogle,
      signInWithMicrosoft,
      signInWithEmail,
      signUpWithEmail,
      resetPassword,
      resendVerification,
      refresh,
      signOut,
    }),
    [user, version, signInWithGoogle, signInWithMicrosoft, signInWithEmail, signUpWithEmail, resetPassword, resendVerification, refresh, signOut]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside <AuthProvider>.");
  return ctx;
}
