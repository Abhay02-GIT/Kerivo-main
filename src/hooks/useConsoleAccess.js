import { useCallback, useEffect, useState } from "react";
import { AUTH_ME_ENDPOINT } from "../lib/config";
import { authHeader } from "../lib/firebase";

/**
 * Asks the backend whether the signed-in visitor may use the console.
 * The backend is the one that decides (and /token enforces it again);
 * this only picks which screen to show.
 *
 * @returns {{ state: "idle"|"checking"|"approved"|"pending"|"unverified"|"error", message: string, recheck: () => void }}
 */
export function useConsoleAccess(user, enabled, refreshKey = 0) {
  const [state, setState] = useState("idle");
  const [message, setMessage] = useState("");
  const [run, setRun] = useState(0);

  useEffect(() => {
    if (!user || !enabled) {
      setState("idle");
      return undefined;
    }
    let alive = true;
    setState("checking");
    (async () => {
      try {
        const resp = await fetch(AUTH_ME_ENDPOINT, {
          headers: await authHeader({ forceRefresh: run > 0 || refreshKey > 0 }),
          cache: "no-store",
        });
        let body = null;
        try {
          body = await resp.json();
        } catch {
          /* non-JSON */
        }
        if (!alive) return;
        if (resp.ok) {
          if (!body?.email_verified) setState("unverified");
          else setState(body.approved ? "approved" : "pending");
          return;
        }
        setMessage(
          (typeof body?.detail === "string" && body.detail) ||
            (resp.status === 404
              ? "The voice server needs updating before sign-in can work."
              : `Couldn't check your access (error ${resp.status}).`)
        );
        setState("error");
      } catch {
        if (!alive) return;
        setMessage("Couldn't reach the voice server to check your access.");
        setState("error");
      }
    })();
    return () => {
      alive = false;
    };
  }, [user, enabled, run, refreshKey]);

  const recheck = useCallback(() => setRun((n) => n + 1), []);
  return { state, message, recheck };
}
