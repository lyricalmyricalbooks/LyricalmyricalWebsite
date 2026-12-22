import { useState } from "react";
import { adminApi } from "./api";
import "./riso/components"; // brings the admin's style sheets
import { loginErrorMessage } from "./loginError";
import { Glyph } from "./riso/bento";

interface LoginProps {
  onLogin: (token: string) => void;
}

/** The shop's front page, worked out from the admin address (the site may live under a sub-path). */
function shopHref() {
  const path = window.location.pathname;
  const at = path.toLowerCase().indexOf("/admin");
  return (at !== -1 ? path.substring(0, at) : "") + "/";
}

export function Login({ onLogin }: LoginProps) {
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleGoogleLogin = async () => {
    setLoading(true);
    setError("");
    try {
      const { token } = await adminApi.login();
      onLogin(token);
    } catch (err: unknown) {
      setError(loginErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  // The owner's poster: the stacked name, a taped label, the stripes and star. It matches the inventory app's sign-in page.
  return (
    <div className="rp rp-calm">
      <main className="rp-poster">
        <div className="rp-poster-frame">
          <h1 className="rp-poster-name" aria-label="Lyricalmyrical Books, website admin">
            <span aria-hidden>Lyrical</span><span aria-hidden>Myrical</span><span aria-hidden>Books</span>
          </h1>
          <p className="rp-poster-tape" aria-hidden>website admin</p>
          <div className="rp-poster-band" aria-hidden><i /><i /><b /></div>
          <button type="button" className="rp-poster-go" onClick={handleGoogleLogin} disabled={loading} aria-busy={loading || undefined}>
            <span aria-hidden><GoogleMark /></span>{loading ? "Waiting for Google…" : "Sign in w/ Google"}
          </button>
          {loading && <p className="rp-poster-note" role="status">Finish signing in in the Google window that opened.</p>}
          {error && <p role="alert" className="rp-poster-note" data-tone="error"><Glyph k="⚠" /> {error}</p>}
          <div className="rp-poster-foot">
            <span>Authorized personnel only</span>
            <a href={shopHref()}>Back to the shop</a>
          </div>
        </div>
      </main>
    </div>
  );
}

/** Google's own coloured G. Its colours are Google's and never follow the admin's. */
function GoogleMark() {
  return (
    <svg viewBox="0 0 48 48" width="100%" height="100%">
      <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.7 17.74 9.5 24 9.5z"/>
      <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"/>
      <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"/>
      <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"/>
    </svg>
  );
}
