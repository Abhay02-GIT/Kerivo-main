import { initializeApp } from "firebase/app";
import { getAuth } from "firebase/auth";

/**
 * Firebase Authentication for the live console.
 * Values come from .env (VITE_FIREBASE_*). They identify the Firebase project
 * and are safe to ship in the website; access is enforced by the backend,
 * which verifies every sign-in token before handing out a call ticket.
 */
const config = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
};

export const authConfigured = Boolean(config.apiKey && config.authDomain && config.projectId);
export const auth = authConfigured ? getAuth(initializeApp(config)) : null;

/** `Authorization` header for backend calls, or {} when nobody is signed in. */
export async function authHeader({ forceRefresh = false } = {}) {
  const user = auth?.currentUser;
  if (!user) return {};
  return { Authorization: `Bearer ${await user.getIdToken(forceRefresh)}` };
}
