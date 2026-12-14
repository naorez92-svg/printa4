import { useEffect, useState, lazy, Suspense } from "react";
import { supabase } from "./lib/supabase";
import AccessibilityWidget from "./components/AccessibilityWidget";
import InAppBrowserBanner from "./components/InAppBrowserBanner";
import { track, pageView, identify } from "./hooks/useEvents";

// Route-level code splitting: Login (marketing + auth), Dashboard (the entire
// authed app — Create/Jewish/Students/Admin/…), and PublicBooklet load on demand.
// A logged-out visitor no longer downloads the Dashboard tree; a /b/:token visitor
// downloads neither Login nor Dashboard. Cuts the landing first-paint bundle ~40%.
const Login = lazy(() => import("./pages/Login"));
const Dashboard = lazy(() => import("./pages/Dashboard"));
const PublicBooklet = lazy(() => import("./pages/PublicBooklet"));
const BookletFeedback = lazy(() => import("./pages/BookletFeedback"));

// Weekly-nudge deep link survival: the email CTA carries ?wk=1&child=... but a
// logged-OUT recipient goes through magic-link auth, whose redirect drops the
// query string. Stash it before anything else runs; Dashboard consumes and
// clears it after login (24h freshness guard there).
try {
  const qs = new URLSearchParams(window.location.search);
  if (qs.get("wk") === "1") {
    localStorage.setItem("beshvili_wk_starter", JSON.stringify({ search: window.location.search, at: Date.now() }));
    // The stash now holds the starter (Dashboard falls back to it), so strip the
    // child's name / grade / goal from the address bar BEFORE main.jsx calls
    // initPixel(): Meta receives the page URL with every pixel event.
    ["wk", "child", "grade", "goal", "level", "weak"].forEach((k) => qs.delete(k));
    const rest = qs.toString();
    window.history.replaceState(window.history.state, "", window.location.pathname + (rest ? `?${rest}` : "") + window.location.hash);
  }
} catch { /* storage blocked — deep link degrades gracefully (and the pixel stays off for this URL) */ }

// /b/:token — public booklet share page (no auth needed)
const shareMatch = window.location.pathname.match(/^\/b\/([0-9a-f-]{36})$/i);
// /f/:token — printed-booklet feedback form, reached via the QR on the page
const feedbackMatch = window.location.pathname.match(/^\/f\/([0-9a-f-]{36})$/i);
// /compass — מצפן moved to its own standalone site (compass/ app, separate
// Vercel project). Old links bounce there so they never land on beshvili.
const compassMatch = /^\/compass(\/|$)/.test(window.location.pathname);
const COMPASS_URL = "https://mitzpen.vercel.app";

// Side-effect belongs in an effect, not the render body (StrictMode renders twice).
function CompassRedirect() {
  useEffect(() => { window.location.replace(COMPASS_URL); }, []);
  return PageSpinner;
}

// Full-screen loading spinner — reused for the session check AND the lazy-chunk
// fetch so there's no second, differently-styled flash between the two.
const PageSpinner = (
  <div className="min-h-screen bg-canvas flex items-center justify-center" dir="rtl">
    <div className="flex gap-1">
      {[0, 1, 2].map((i) => (
        <div key={i} className="w-2.5 h-2.5 rounded-full bg-magic animate-bounce" style={{ animationDelay: `${i * 0.15}s` }} />
      ))}
    </div>
  </div>
);

export function shouldSendToPacks(loc) {
  if (loc.pathname !== "/") return false;
  if (loc.hash && loc.hash.length > 1) return false;
  const qs = new URLSearchParams(loc.search);
  return !["code", "error", "error_description", "token_hash", "type", "login"].some((k) => qs.has(k));
}

function AuthApp() {
  const [session, setSession] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setLoading(false);
    }).catch(() => {
      // Never leave the user stuck on the loading spinner if the session lookup
      // rejects (network blip / storage error) — fall through to the login screen.
      setSession(null);
      setLoading(false);
    });
    const { data: sub } = supabase.auth.onAuthStateChange((_e, s) => {
      setSession(s);
      if (_e === "SIGNED_IN" && s?.user) {
        // supabase fires SIGNED_IN on token refresh / tab-refocus / reload too,
        // not just real logins. Count once per tab-session (sessionStorage
        // survives reloads within a tab, resets per tab) to avoid inflation.
        let alreadyCounted = false;
        try {
          alreadyCounted = sessionStorage.getItem("beshvili_session_counted") === s.user.id;
          sessionStorage.setItem("beshvili_session_counted", s.user.id);
        } catch { /* ignore */ }
        if (alreadyCounted) return;

        track("session_start", {});
        identify(s.user.id);
        // Distinguish first-ever signup from a returning login (no extra query —
        // the auth user carries created_at).
        const createdMs = new Date(s.user.created_at).getTime();
        const isNew = Number.isFinite(createdMs) && Date.now() - createdMs < 2 * 60 * 1000;
        track(isNew ? "signup_completed" : "login_completed", {
          method: s.user.app_metadata?.provider ?? "magic_link",
        });
      } else if (_e === "SIGNED_OUT") {
        try { sessionStorage.removeItem("beshvili_session_counted"); } catch { /* ignore */ }
        track("sign_out", {});
      }
    });
    return () => sub.subscription.unsubscribe();
  }, []);

  // Landing vs app page-view — fired once after the session resolves.
  useEffect(() => {
    if (loading) return;
    pageView(session ? "app" : "landing");
  }, [loading]); // eslint-disable-line react-hooks/exhaustive-deps

  // Active-day signal: fire once per calendar day per device for a logged-in user.
  // session_start is deduped per browser tab, so it can't measure "came back on a
  // later day" — the literal definition of a returning user (the cohort we need to
  // understand the 1→2 booklet drop-off). The localStorage date-gate makes this
  // idempotent even though `session` changes identity on every token refresh.
  useEffect(() => {
    if (loading || !session?.user) return;
    try {
      const today = new Date().toISOString().slice(0, 10); // YYYY-MM-DD
      if (localStorage.getItem("beshvili_active_day") !== today) {
        localStorage.setItem("beshvili_active_day", today);
        track("app_day_active", {});
      }
    } catch { /* storage blocked — skip */ }
  }, [loading, session]);

  // The front page for a logged-out visitor is the pack store (/packs), while the
  // booklet generator is not open to new sign-ups. /login still shows the old
  // landing + sign-in for existing users. Never redirect an auth return (magic
  // link / OAuth put tokens or errors in the hash or the query).
  const sendToPacks = !loading && !session && shouldSendToPacks(window.location);
  useEffect(() => {
    if (sendToPacks) window.location.replace("/packs" + window.location.search);
  }, [sendToPacks]);

  if (loading || sendToPacks) return PageSpinner;
  return (
    <Suspense fallback={PageSpinner}>
      {session ? <Dashboard /> : <Login />}
    </Suspense>
  );
}

export default function App() {
  return (
    <>
      <InAppBrowserBanner />
      {compassMatch ? (
        <CompassRedirect />
      ) : shareMatch ? (
        <Suspense fallback={PageSpinner}>
          <PublicBooklet token={shareMatch[1]} />
        </Suspense>
      ) : feedbackMatch ? (
        <Suspense fallback={PageSpinner}>
          <BookletFeedback token={feedbackMatch[1]} />
        </Suspense>
      ) : (
        <AuthApp />
      )}
      <AccessibilityWidget />
    </>
  );
}
