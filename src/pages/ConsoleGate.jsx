import { useState } from "react";
import { Navigate } from "react-router-dom";
import { Clock3, MailCheck, ShieldAlert } from "lucide-react";
import { authErrorMessage, useAuth } from "../auth/AuthProvider";
import { useBackendStatus } from "../hooks/useBackendStatus";
import { useConsoleAccess } from "../hooks/useConsoleAccess";
import { CONTACT } from "../content/site";
import { Eyebrow } from "../components/ui";
import BookDemo from "./BookDemo";
import "../styles/book-demo.css";
import "../styles/auth.css";

/**
 * Sits in front of the live console:
 *   not signed in            -> /login
 *   email not verified       -> "check your inbox"
 *   backend down             -> the "book a demo" page
 *   signed in, not approved  -> "waiting for approval"
 *   approved                 -> the console
 * The backend checks the same things again before it hands out a call ticket,
 * so skipping this screen in the browser doesn't get anyone a call.
 */
export default function ConsoleGate({ Console }) {
  const { user, loading, configured, version } = useAuth();
  const verified = Boolean(user?.emailVerified);
  const { status, retry } = useBackendStatus();
  const access = useConsoleAccess(verified ? user : null, status === "online", version);

  if (!configured) {
    return (
      <AccessCard icon={ShieldAlert} title="Sign-in isn't set up yet">
        <p className="auth-card__lead">The live console needs sign-in, which hasn't been configured on this site yet.</p>
      </AccessCard>
    );
  }
  if (loading) return <Checking text="Checking your sign-in…" />;
  if (!user) return <Navigate to="/login?next=%2Fconsole" replace />;
  if (!verified) return <VerifyEmail />;

  if (status === "checking") return <Checking text="Connecting to the voice agent…" />;
  if (status !== "online") return <BookDemo onRetry={retry} />;

  if (access.state === "idle" || access.state === "checking") return <Checking text="Checking your access…" />;
  if (access.state === "unverified") return <VerifyEmail />;
  if (access.state === "pending") return <Pending onRecheck={access.recheck} />;
  if (access.state === "error") {
    return (
      <AccessCard icon={ShieldAlert} title="Couldn't open the console">
        <p className="auth-card__lead">{access.message}</p>
        <Actions primary={{ label: "Try again", onClick: access.recheck }} />
      </AccessCard>
    );
  }
  return <Console />;
}

function Checking({ text }) {
  return (
    <main className="bd-check" aria-busy="true" aria-live="polite">
      <span className="bd-check__dot" aria-hidden="true" />
      <p>{text}</p>
    </main>
  );
}

function AccessCard({ icon: Icon, title, children }) {
  return (
    <main id="main" className="auth">
      <div className="shell auth__shell">
        <section className="bd-card auth-card auth-card--wide" aria-live="polite">
          <Icon className="auth-card__icon" size={40} strokeWidth={1.6} aria-hidden="true" />
          <Eyebrow accent="emerald">Live console access</Eyebrow>
          <h1 className="auth-card__title">{title}</h1>
          {children}
        </section>
      </div>
    </main>
  );
}

/** Primary button + "Sign out", with a busy state and inline error. */
function Actions({ primary, secondary }) {
  const { signOut } = useAuth();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const wrap = (fn) => async () => {
    setBusy(true);
    setError("");
    try {
      await fn();
    } catch (err) {
      setError(authErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };
  return (
    <>
      {error && <p className="bd-error" role="alert">{error}</p>}
      <div className="auth-actions">
        {primary && (
          <button type="button" className="bd-submit" disabled={busy} onClick={wrap(primary.onClick)}>
            {busy ? "Please wait…" : primary.label}
          </button>
        )}
        {secondary && (
          <button type="button" className="auth-secondary" disabled={busy} onClick={wrap(secondary.onClick)}>
            {secondary.label}
          </button>
        )}
        <button type="button" className="auth-secondary" disabled={busy} onClick={wrap(signOut)}>
          Sign out
        </button>
      </div>
    </>
  );
}

function VerifyEmail() {
  const { user, refresh, resendVerification } = useAuth();
  const [sent, setSent] = useState(false);
  return (
    <AccessCard icon={MailCheck} title="Verify your email to continue">
      <p className="auth-card__lead">
        We sent a verification link to <strong>{user?.email}</strong>. Open it, then come back and press continue.
        No email? Check your spam folder or send it again.
      </p>
      {sent && <p className="auth-notice" role="status">A new verification email is on its way.</p>}
      <Actions
        primary={{ label: "I've verified — continue", onClick: refresh }}
        secondary={{
          label: "Resend email",
          onClick: async () => {
            await resendVerification();
            setSent(true);
          },
        }}
      />
    </AccessCard>
  );
}

function Pending({ onRecheck }) {
  const { user } = useAuth();
  return (
    <AccessCard icon={Clock3} title="Your account is waiting for approval">
      <p className="auth-card__lead">
        Thanks for signing up{user?.displayName ? `, ${user.displayName.split(" ")[0]}` : ""}. The live console is open to
        approved accounts only while we're in testing, and <strong>{user?.email}</strong> isn't approved yet.
      </p>
      <p className="auth-card__lead">
        To request access, email <a className="auth-link" href={CONTACT.emailHref}>{CONTACT.email}</a> from this address.
      </p>
      <Actions primary={{ label: "Check again", onClick: onRecheck }} />
    </AccessCard>
  );
}
