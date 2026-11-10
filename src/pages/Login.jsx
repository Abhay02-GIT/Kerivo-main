import { useState } from "react";
import { Navigate, useNavigate, useSearchParams } from "react-router-dom";
import { authErrorMessage, useAuth } from "../auth/AuthProvider";
import { BRAND } from "../content/site";
import { Eyebrow } from "../components/ui";
import "../styles/book-demo.css";
import "../styles/auth.css";

const GOOGLE_LOGO = "https://api.iconify.design/logos/google-icon.svg";
const MICROSOFT_LOGO = "https://api.iconify.design/logos/microsoft-icon.svg";

/** Only same-site paths, so ?next= can't send people to another website. */
function safeNext(value) {
  return value && value.startsWith("/") && !value.startsWith("//") ? value : "/console";
}

const COPY = {
  signin: { title: `Sign in to ${BRAND.product}`, lead: "Sign in to use the live console.", submit: "Sign in" },
  signup: { title: "Create your account", lead: "One account gives you access to the live console once it's approved.", submit: "Create account" },
  reset: { title: "Reset your password", lead: "We'll email you a link to choose a new password.", submit: "Send reset link" },
};

export default function Login() {
  const { user, loading, configured, signInWithGoogle, signInWithMicrosoft, signInWithEmail, signUpWithEmail, resetPassword } = useAuth();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const next = safeNext(params.get("next"));

  const [mode, setMode] = useState(params.get("mode") === "signup" ? "signup" : "signin");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  if (!loading && user) return <Navigate to={next} replace />;

  const switchMode = (m) => {
    setMode(m);
    setError("");
    setNotice("");
  };

  const run = async (fn) => {
    setBusy(true);
    setError("");
    setNotice("");
    try {
      await fn();
    } catch (err) {
      setError(authErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const onSubmit = (e) => {
    e.preventDefault();
    if (mode === "reset") {
      run(async () => {
        await resetPassword(email);
        setNotice(`If an account exists for ${email.trim()}, a reset link is on its way. Check your inbox.`);
      });
    } else if (mode === "signup") {
      if (password.length < 8) {
        setError("Please choose a password with at least 8 characters.");
        return;
      }
      run(async () => {
        await signUpWithEmail(name, email, password);
        navigate(next, { replace: true });
      });
    } else {
      run(async () => {
        await signInWithEmail(email, password);
        navigate(next, { replace: true });
      });
    }
  };

  const copy = COPY[mode];

  return (
    <main id="main" className="auth">
      <div className="shell auth__shell">
        <section className="bd-card auth-card" aria-labelledby="auth-title">
          <Eyebrow accent="emerald">Live console access</Eyebrow>
          <h1 id="auth-title" className="auth-card__title">{copy.title}</h1>
          <p className="auth-card__lead">{copy.lead}</p>

          {!configured ? (
            <p className="bd-error" role="alert">
              Sign-in isn't set up on this site yet. Please check back soon.
            </p>
          ) : (
            <>
              {mode !== "reset" && (
                <>
                  <div className="auth-providers">
                    <button type="button" className="auth-provider" disabled={busy} onClick={() => run(signInWithGoogle)}>
                      <img src={GOOGLE_LOGO} alt="" width="20" height="20" />
                      Continue with Google
                    </button>
                    <button type="button" className="auth-provider" disabled={busy} onClick={() => run(signInWithMicrosoft)}>
                      <img src={MICROSOFT_LOGO} alt="" width="20" height="20" />
                      Continue with Microsoft
                    </button>
                  </div>
                  <p className="auth-divider"><span>or with email</span></p>
                </>
              )}

              <form className="auth-form" onSubmit={onSubmit} noValidate={false}>
                {mode === "signup" && (
                  <label className="bd-field">
                    <span className="bd-field__label">Full name</span>
                    <input type="text" autoComplete="name" placeholder="Your name" value={name} onChange={(e) => setName(e.target.value)} />
                  </label>
                )}
                <label className="bd-field">
                  <span className="bd-field__label">Email</span>
                  <input required type="email" autoComplete="email" placeholder="you@company.com" value={email} onChange={(e) => setEmail(e.target.value)} />
                </label>
                {mode !== "reset" && (
                  <label className="bd-field">
                    <span className="bd-field__label auth-field__row">
                      Password
                      {mode === "signin" && (
                        <button type="button" className="auth-link" onClick={() => switchMode("reset")}>
                          Forgot password?
                        </button>
                      )}
                    </span>
                    <input
                      required
                      type="password"
                      minLength={mode === "signup" ? 8 : undefined}
                      autoComplete={mode === "signup" ? "new-password" : "current-password"}
                      placeholder={mode === "signup" ? "At least 8 characters" : "Your password"}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                    />
                  </label>
                )}

                {error && <p className="bd-error" role="alert">{error}</p>}
                {notice && <p className="auth-notice" role="status">{notice}</p>}

                <button type="submit" className="bd-submit" disabled={busy}>
                  {busy ? "Please wait…" : copy.submit}
                </button>
              </form>

              <p className="auth-switch">
                {mode === "signin" && (
                  <>New here? <button type="button" className="auth-link" onClick={() => switchMode("signup")}>Create an account</button></>
                )}
                {mode === "signup" && (
                  <>Already have an account? <button type="button" className="auth-link" onClick={() => switchMode("signin")}>Sign in</button></>
                )}
                {mode === "reset" && (
                  <button type="button" className="auth-link" onClick={() => switchMode("signin")}>Back to sign in</button>
                )}
              </p>
            </>
          )}
        </section>
      </div>
    </main>
  );
}
