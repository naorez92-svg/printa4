import { useEffect, useState } from "react";
import { supabase } from "../lib/supabase";
import Preview from "./Preview";
import EmptyState from "./EmptyState";
import { sanitizeBookletHtml } from "../lib/sanitize";
import { track } from "../hooks/useEvents";

const WORLD_COLORS = {
  "כדורגל": "bg-green-100 text-green-700",
  "גיימינג": "bg-violet-100 text-violet-700",
  "חיות":   "bg-orange-100 text-orange-600",
  "חלל":    "bg-blue-100 text-blue-700",
  "בישול":  "bg-red-100 text-red-600",
  "מוזיקה": "bg-pink-100 text-pink-700",
  "סוסים":  "bg-amber-100 text-amber-700",
  "נינג'ה": "bg-gray-200 text-gray-700",
  "פוקימון":"bg-yellow-100 text-yellow-700",
  "מינקראפט":"bg-lime-100 text-lime-700",
  "כללי":   "bg-magic/10 text-magic",
};

const WORLD_ACCENT = {
  "כדורגל": "border-r-4 border-green-400",
  "גיימינג": "border-r-4 border-violet-500",
  "חיות":   "border-r-4 border-orange-400",
  "חלל":    "border-r-4 border-blue-500",
  "בישול":  "border-r-4 border-red-400",
  "מוזיקה": "border-r-4 border-pink-500",
  "סוסים":  "border-r-4 border-amber-500",
  "נינג'ה": "border-r-4 border-gray-500",
  "פוקימון":"border-r-4 border-yellow-400",
  "מינקראפט":"border-r-4 border-lime-500",
  "כללי":   "border-r-4 border-magic",
};

const WORLD_EMOJI = {
  "כדורגל": "⚽", "גיימינג": "🎮", "חיות": "🐾",
  "חלל": "🚀",   "בישול": "🍳",   "מוזיקה": "🎵",
  "סוסים": "🐴", "נינג'ה": "🥷",  "פוקימון": "⚡",
  "מינקראפט": "🧱", "כללי": "📚",
};

const DIFFICULTY_LABEL = { too_hard: "קשה מדי 🥵", just_right: "בדיוק ברמה 🎯", too_easy: "קל מדי 🥱" };
const MISTAKES_LABEL   = { none: "בלי טעויות 🏆", few: "כמה טעויות ✏️", many: "הרבה טעויות 🔁" };
const FILLED_BY_LABEL  = { parent: "הורה", teacher: "מורה", student: "תלמיד/ה" };

// Turn reported results into a `weaknesses` hint for the corrective booklet.
function weaknessesFromResults(results) {
  const texts = [...new Set(results.map(r => r.hard_text).filter(Boolean))].slice(0, 3);
  if (texts.length) return texts.join("; ").slice(0, 300);
  if (results.some(r => r.mistakes === "many"))       return "בחוברת הקודמת היו הרבה טעויות — לחזור על הבסיס בהדרגה עם הרבה דוגמאות פתורות";
  if (results.some(r => r.difficulty === "too_hard")) return "החוברת הקודמת הייתה קשה מדי — להתחיל קל יותר ולעלות בהדרגה";
  if (results.some(r => r.difficulty === "too_easy")) return "החוברת הקודמת הייתה קלה מדי — להעלות רמת אתגר";
  return "";
}

// Ready-to-send WhatsApp progress report — the private teacher's "why I'm
// worth ₪120/hour" message to the paying parent, generated in one tap.
function parentReportText(b, results) {
  const latest = results[0];
  const hard = results.map(r => r.hard_text).filter(Boolean)[0];
  const lines = [
    `שלום! עדכון קצר על ${b.child_name || "הילד/ה"} 📚`,
    `תרגלנו: ${b.goal || b.title}`,
  ];
  if (latest?.mistakes)   lines.push(`ביצוע: ${MISTAKES_LABEL[latest.mistakes]}`);
  if (latest?.difficulty) lines.push(`רמת קושי: ${DIFFICULTY_LABEL[latest.difficulty]}`);
  if (hard) lines.push(`בפעם הבאה נחזק: ${hard}`);
  lines.push("", "החוברות נוצרות אישית עבורו/ה עם בשבילי ✨ beshvili.com");
  return lines.join("\n");
}

function isToday(ts) {
  const d = new Date(ts);
  const now = new Date();
  return d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth() && d.getDate() === now.getDate();
}

function UpgradeNudge({ onUpgrade }) {
  return (
    <div className="bg-gradient-to-l from-magic/10 to-brand/10 border border-magic/25 rounded-2xl px-4 py-3.5 flex items-center gap-3">
      <div className="flex-1">
        <p className="text-sm font-semibold text-ink">✨ מרוצה? תגדילי את האפקט</p>
        <p className="text-xs text-ink/55 mt-0.5">תוכנית מורה — 20 חוברות לחודש, מפתח תשובות, ניהול תלמידים</p>
      </div>
      <button
        onClick={onUpgrade}
        className="flex-shrink-0 bg-gradient-to-l from-brand to-magic text-white rounded-xl px-4 py-2 text-sm font-semibold hover:opacity-90 transition-opacity shadow-sm whitespace-nowrap"
      >
        שדרגי ✨
      </button>
    </div>
  );
}

export default function History({ isPro = false, onUpgrade, onCreateNew, onCreateSimilar }) {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [search, setSearch] = useState("");
  // Most recently opened row — only its Preview listens for Ctrl+P, so the
  // shortcut prints the booklet the user is actually looking at.
  const [lastOpenedId, setLastOpenedId] = useState(null);
  // Feedback-loop results (scanned QR → /f/ form), grouped by booklet.
  const [resultsByBooklet, setResultsByBooklet] = useState({});

  useEffect(() => {
    supabase
      .from("booklets")
      .select("id, title, world, child_name, grade, created_at, goal, level")
      .order("created_at", { ascending: false })
      .then(({ data, error }) => {
        if (error) { setLoadError(true); track("history_load_failed", {}); }
        setItems(data ?? []);
        setLoading(false);
      });
    // RLS returns only results for the user's own booklets. Failure here is
    // non-fatal — the history list works without badges (e.g. pre-migration).
    supabase
      .from("booklet_results")
      .select("booklet_id, filled_by, difficulty, mistakes, hard_text, created_at")
      .order("created_at", { ascending: false })
      .then(({ data }) => {
        const map = {};
        for (const r of data ?? []) (map[r.booklet_id] ??= []).push(r);
        setResultsByBooklet(map);
      });
  }, []);

  const onDelete = (id) => setItems((prev) => prev.filter((b) => b.id !== id));

  const filtered = search.trim()
    ? items.filter(b =>
        b.title?.includes(search) ||
        b.world?.includes(search) ||
        b.child_name?.includes(search)
      )
    : items;

  const totalSavedMin = items.length * 45;
  const totalSavedStr = totalSavedMin >= 120
    ? `${(totalSavedMin / 60).toFixed(1).replace(".0", "")} שעות`
    : `${totalSavedMin} דק'`;

  return (
    <section className="space-y-3">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-xl font-semibold flex-shrink-0">החוברות שלי</h2>
        {items.length > 3 && (
          <div className="relative flex-1 max-w-xs">
            <input
              type="text"
              placeholder="🔍 חיפוש..."
              value={search}
              onChange={e => {
                if (!search && e.target.value) track("history_search_used", {});
                setSearch(e.target.value);
              }}
              className="w-full border border-ink/15 rounded-xl p-2 pr-3 text-right bg-white text-sm outline-none focus:border-magic text-ink"
            />
            {search && (
              <button
                onClick={() => setSearch("")}
                className="absolute left-2.5 top-1/2 -translate-y-1/2 text-ink/30 hover:text-ink text-lg leading-none"
              >
                ×
              </button>
            )}
          </div>
        )}
      </div>

      {/* Total time saved summary */}
      {!loading && items.length > 0 && (
        <div className="bg-gradient-to-l from-grow/12 to-grow/5 border border-grow/25 rounded-2xl px-4 py-4 flex items-center justify-between">
          <div>
            <div className="text-[11px] font-semibold text-grow/70 mb-0.5">⏱ סה״כ חסכת בהכנות</div>
            <div className="text-2xl font-bold text-grow font-display leading-none">~{totalSavedStr}</div>
            <div className="text-[10px] text-ink/35 mt-1">הערכה: {items.length} חוברות × ~45 דק׳</div>
          </div>
          <div className="text-5xl">🏆</div>
        </div>
      )}

      {loading && (
        <div className="space-y-3" aria-hidden="true">
          {[0, 1, 2].map((i) => (
            <div key={i} className="bg-white rounded-xl border border-ink/5 shadow-sm p-4 flex items-center gap-3">
              <div className="w-10 h-10 rounded-full bg-ink/8 animate-pulse flex-shrink-0" />
              <div className="flex-1 space-y-2">
                <div className="h-3.5 bg-ink/8 rounded animate-pulse w-2/3" />
                <div className="h-2.5 bg-ink/6 rounded animate-pulse w-1/3" />
              </div>
            </div>
          ))}
        </div>
      )}
      {loadError && <p className="text-red-500 text-sm">שגיאה בטעינת החוברות — נסה לרענן את הדף</p>}
      {!loading && items.length === 0 && !loadError && (
        <EmptyState
          emoji="📚"
          title="עדיין לא יצרת חוברות"
          subtitle="החוברת הראשונה שלך מוכנה תוך 60 שניות. כל החוברות שתיצרי יישמרו כאן בענן — גישה מכל מכשיר."
          actionLabel={onCreateNew ? "✨ צרי חוברת ראשונה" : undefined}
          onAction={onCreateNew}
        />
      )}
      {!loading && items.length > 0 && filtered.length === 0 && (
        <p className="text-ink/40 text-sm text-center py-4">לא נמצאו תוצאות עבור "{search}"</p>
      )}
      {filtered.map((b, i) => (
        <BookletRow key={b.id} booklet={b} onDelete={onDelete} index={i} onCreateSimilar={onCreateSimilar}
          results={resultsByBooklet[b.id]} printActive={lastOpenedId === b.id} onOpened={setLastOpenedId} />
      ))}
      {!loading && items.length >= 2 && !isPro && onUpgrade && (
        <UpgradeNudge onUpgrade={onUpgrade} />
      )}
    </section>
  );
}

function BookletRow({ booklet: b, onDelete, index = 0, onCreateSimilar, results, printActive = true, onOpened }) {
  const [html, setHtml] = useState(null);
  const [shareToken, setShareToken] = useState(null);
  const [loadingHtml, setLoadingHtml] = useState(false);
  const [loadError, setLoadError] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [delError, setDelError] = useState(false);

  const toggle = async () => {
    if (html) { setHtml(null); setShareToken(null); return; }
    if (loadingHtml) return;
    track("history_booklet_opened", { booklet_id: b.id, world: b.world });
    setLoadingHtml(true);
    setLoadError(false);
    const { data, error } = await supabase.from("booklets").select("html, share_token").eq("id", b.id).single();
    setLoadingHtml(false);
    if (error || !data?.html) {
      // Without this the row silently snaps back to "פתח" and looks broken.
      setLoadError(true);
      track("history_open_failed", { booklet_id: b.id });
      return;
    }
    // Sanitize at the point of render, not just at creation (mirrors
    // PublicBooklet): DB-stored HTML is not a trust boundary, and Preview's
    // new-tab/download paths render it OUTSIDE the sandboxed iframe.
    setHtml(sanitizeBookletHtml(data.html));
    setShareToken(data.share_token ?? null);
    onOpened?.(b.id);
  };

  const del = async () => {
    if (!confirm(`למחוק את "${b.title}"?`)) return;
    setDeleting(true);
    setDelError(false);
    const { error } = await supabase.from("booklets").delete().eq("id", b.id);
    setDeleting(false);
    if (error) { setDelError(true); track("history_delete_failed", { booklet_id: b.id }); return; }
    track("history_booklet_deleted", { booklet_id: b.id, world: b.world });
    onDelete(b.id);
  };

  const fmtDate = (ts) => {
    if (isToday(ts)) return "היום";
    return new Date(ts).toLocaleDateString("he-IL", { day: "numeric", month: "short" });
  };

  const world = b.world || "כללי";
  const accentClass = WORLD_ACCENT[world] ?? "border-r-4 border-magic";
  const dotClass    = WORLD_COLORS[world] ?? "bg-magic/10 text-magic";
  const emoji       = WORLD_EMOJI[world]  ?? "📚";
  const today       = isToday(b.created_at);

  return (
    <div
      className={`animate-fade-up bg-white rounded-xl ${accentClass} border ${today ? "border-brand/25 shadow-md shadow-brand/8" : "border-ink/5 shadow-sm"} overflow-hidden`}
      style={{ animationDelay: `${Math.min(index * 0.06, 0.4)}s` }}
    >
      <div className="p-4 flex items-center gap-3">
        {/* World emoji circle */}
        <div className={`flex-shrink-0 w-10 h-10 rounded-full flex items-center justify-center text-lg ${dotClass}`}>
          {emoji}
        </div>

        {/* Text */}
        <div className="flex-1 min-w-0">
          <div className="font-display font-semibold truncate text-ink leading-snug">{b.title}</div>
          <div className="flex items-center gap-2 mt-0.5 flex-wrap">
            {b.child_name && <span className="text-xs text-ink/50">{b.child_name}</span>}
            <span className="text-xs text-ink/30">{fmtDate(b.created_at)}</span>
            {today && (
              <span className="text-[10px] font-semibold bg-brand/15 text-brand rounded-full px-1.5 py-0.5">היום ✨</span>
            )}
            <span className="text-[10px] text-ink/25 bg-canvas rounded-full px-1.5 py-0.5">⏱ ~45 דק' נחסכו</span>
          </div>
        </div>

        {/* Actions */}
        <div className="flex gap-2 flex-shrink-0 items-center">
          {onCreateSimilar && (
            <button
              onClick={() => onCreateSimilar(b)}
              className="text-[11px] bg-brand/10 text-brand font-semibold rounded-full px-2.5 py-1 hover:bg-brand/20 transition-colors whitespace-nowrap"
              title="צור חוברת דומה"
            >
              ✦ דומה
            </button>
          )}
          <button
            onClick={toggle}
            className={`text-sm font-medium hover:underline min-w-[44px] min-h-[44px] px-2 -mx-1 flex items-center justify-center ${loadError ? "text-red-500" : "text-magic"}`}
          >
            {loadingHtml ? "…" : html ? "סגור" : loadError ? "נסי שוב" : "פתח"}
          </button>
          <button
            onClick={del}
            disabled={deleting}
            aria-label={`מחק את ${b.title}`}
            className={`text-sm min-w-[44px] min-h-[44px] px-2 -mx-1 flex items-center justify-center ${delError ? "text-red-600 font-medium" : "text-red-400 hover:text-red-600"} disabled:opacity-40`}
            title={delError ? "מחיקה נכשלה — לחץ לנסות שוב" : "מחק"}
          >
            {deleting ? "…" : delError ? "✕ שגיאה" : "✕"}
          </button>
        </div>
      </div>
      {/* Feedback-loop strip: someone scanned the printed QR and reported back */}
      {results?.length > 0 && (
        <div className="border-t border-ink/5 bg-grow/[0.04] px-4 py-2.5 flex items-center gap-2 flex-wrap">
          <span className="text-[11px] font-semibold text-grow whitespace-nowrap">
            📬 {results.length === 1 ? "עדכון אחד" : `${results.length} עדכונים`}
            {results[0].mistakes && ` · ${MISTAKES_LABEL[results[0].mistakes]}`}
            {!results[0].mistakes && results[0].difficulty && ` · ${DIFFICULTY_LABEL[results[0].difficulty]}`}
            {` (${FILLED_BY_LABEL[results[0].filled_by] ?? ""})`}
          </span>
          {results[0].hard_text && (
            <span className="text-[11px] text-ink/45 truncate max-w-[220px]" title={results[0].hard_text}>
              „{results[0].hard_text}”
            </span>
          )}
          <span className="flex-1" />
          {onCreateSimilar && (
            <button
              onClick={() => {
                track("corrective_booklet_clicked", { booklet_id: b.id, results: results.length });
                onCreateSimilar(b, { weaknesses: weaknessesFromResults(results) });
              }}
              className="text-[11px] bg-magic text-white font-semibold rounded-full px-3 py-1.5 hover:opacity-90 transition-opacity whitespace-nowrap shadow-sm"
            >
              🎯 חוברת תיקון
            </button>
          )}
          <button
            onClick={() => {
              track("parent_report_clicked", { booklet_id: b.id });
              const url = "https://wa.me/?text=" + encodeURIComponent(parentReportText(b, results));
              const w = window.open(url, "_blank");
              if (!w) location.href = url;
            }}
            className="text-[11px] border border-[#25D366] text-[#128C7E] font-semibold rounded-full px-3 py-1.5 hover:bg-[#25D366]/5 transition-colors whitespace-nowrap"
          >
            📋 דו״ח להורה
          </button>
        </div>
      )}
      {html && (
        <div className="border-t border-ink/5 p-4">
          <Preview html={html} shareToken={shareToken} title={b.title} context="history" bookletId={b.id} active={printActive} />
        </div>
      )}
    </div>
  );
}
