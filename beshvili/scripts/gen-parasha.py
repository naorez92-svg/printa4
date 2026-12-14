#!/usr/bin/env python3
"""Generate free weekly parasha pages (SEO) for beshvili.com/parasha/."""
import html, json, os, sys

OUT = sys.argv[1]
SITE = "https://www.beshvili.com"

P = [
  dict(slug="vayigash", name="ויגש", date="שבת 19.12", iso="2026-12-19",
    lead="יהודה ניגש אל יוסף, יוסף מתגלה לאחים, ויעקב יורד עם כל המשפחה למצרים.",
    story=[
      "בסוף הפרשה הקודמת נמצא הגביע של יוסף באמתחת של בנימין, ויוסף אמר שבנימין יישאר עבד במצרים.",
      "יהודה ניגש אל יוסף. הוא מספר כמה יעקב אוהב את בנימין, ומבקש להישאר עבד במקומו, כדי שבנימין יחזור הביתה לאבא.",
      "יוסף כבר לא יכול להתאפק. הוא מוציא את כולם מהחדר, בוכה, ואומר לאחים: \"אני יוסף, העוד אבי חי?\"",
      "האחים נבהלים, אבל יוסף מרגיע אותם: לא אתם שלחתם אותי לכאן, אלא האלוקים, כדי שאוכל לדאוג לכולם בשנות הרעב.",
      "יוסף שולח עגלות להביא את יעקב. כשיעקב שומע שיוסף חי, הוא אומר: \"רב, עוד יוסף בני חי\". הוא יורד למצרים עם כל המשפחה, שבעים נפש, ופוגש את יוסף בארץ גושן.",
    ],
    words=[("ויגש","ניגש, התקרב"),("התאפק","החזיק את הרגש בפנים"),("עגלות","כלי רכב שרתמו אליהם בהמות")],
    questions=[
      "יהודה היה מוכן להישאר עבד במקום בנימין. מתי ויתרתם על משהו בשביל אח או חבר?",
      "יוסף לא כעס על האחים, אלא חיפש את הטוב שיצא מהסיפור. האם קרה לכם משהו קשה שבסוף יצא ממנו משהו טוב?",
      "למה לדעתכם יוסף שאל קודם כל \"העוד אבי חי?\", כשהוא כבר ידע שיעקב חי?",
    ],
    tf=[("יהודה ביקש להישאר עבד במקום בנימין.",True),("יוסף התגלה לאחים מול כל המצרים בחדר.",False),("יעקב ירד למצרים עם שבעים נפש.",True),("יוסף שלח לאבא שלו ספינות.",False)],
    nxt="vayechi", prv=None),
  dict(slug="vayechi", name="ויחי", date="שבת 26.12", iso="2026-12-26",
    lead="יעקב מברך את הנכדים ואת שנים עשר בניו, ובפרשה הזאת מסתיים ספר בראשית.",
    story=[
      "יעקב חי במצרים שבע עשרה שנה. כשהוא מרגיש שהוא מזדקן, הוא מבקש מיוסף להבטיח שיקבור אותו בארץ כנען, ולא במצרים.",
      "יוסף מביא אל יעקב את שני בניו, מנשה ואפרים. יעקב משכל את ידיו: את יד ימין הוא שם על ראש אפרים הצעיר, ואת יד שמאל על ראש מנשה הבכור.",
      "יעקב אוסף את כל שנים עשר בניו, ונותן לכל אחד ברכה משלו, שמתאימה רק לו.",
      "אחרי שיעקב נפטר, יוסף והאחים קוברים אותו במערת המכפלה בחברון.",
      "האחים מפחדים שעכשיו יוסף ינקום בהם. יוסף מרגיע אותם ואומר: \"אתם חשבתם עלי רעה, אלוקים חשבה לטובה\". בסוף הפרשה יוסף נפטר, ומבטיח שה' יוציא את בני ישראל ממצרים.",
    ],
    words=[("שיכל את ידיו","הצליב את הידיים"),("בכור","הבן שנולד ראשון"),("מערת המכפלה","המקום בחברון שבו קבורים האבות והאמהות")],
    questions=[
      "יעקב נתן לכל בן ברכה אחרת. איזו ברכה הייתם נותנים לכל אחד מהמשפחה שלכם?",
      "עד היום מברכים ילדים בליל שבת \"ישימך אלוקים כאפרים וכמנשה\". למה דווקא הם?",
      "האחים פחדו מיוסף גם אחרי שנים. למה קשה לפעמים להאמין שמישהו באמת סלח?",
    ],
    tf=[("יעקב חי במצרים שבע עשרה שנה.",True),("יעקב שם את יד ימין על ראש מנשה.",False),("יעקב נקבר במערת המכפלה.",True),("בפרשה הזאת מסתיים ספר שמות.",False)],
    nxt="shemot", prv="vayigash"),
  dict(slug="shemot", name="שמות", date="שבת 2.1", iso="2027-01-02",
    lead="מלך חדש משעבד את בני ישראל, משה נולד וגדל בבית פרעה, ומהסנה הבוער ה' שולח אותו להוציא את העם.",
    story=[
      "בני ישראל גדלים ומתרבים במצרים. קם מלך חדש, שלא מכיר את יוסף, והוא משעבד אותם בעבודה קשה של טיט ולבנים.",
      "פרעה מצווה על המיילדות, שפרה ופועה, להרוג את הבנים שנולדים. הן מפחדות מה' ולא עושות את מה שפרעה אמר.",
      "משה נולד, ואמו מסתירה אותו שלושה חודשים. אחר כך היא שמה אותו בתיבה על היאור. בת פרעה מוצאת אותו, ומגדלת אותו בארמון.",
      "משה גדל ורואה מצרי מכה עבד עברי. הוא מציל את העברי, ובורח למדין. שם הוא נעשה רועה צאן.",
      "ליד הר חורב משה רואה סנה בוער באש, אבל הסנה לא נשרף. ה' קורא לו מתוך הסנה ושולח אותו אל פרעה. משה שואל \"מי אנכי?\", וה' עונה לו: \"כי אהיה עמך\".",
    ],
    words=[("שעבוד","עבודה בכוח, בלי חופש"),("יאור","הנהר של מצרים"),("סנה","שיח קוצני")],
    questions=[
      "משה שאל \"מי אנכי?\". מתי הרגשתם שמשהו גדול עליכם, ובכל זאת הצלחתם?",
      "שפרה ופועה לא עשו מה שהמלך ציווה. מתי נכון לא להקשיב למישהו חזק?",
      "משה הרגיש את הצער של אחרים, גם כשהוא עצמו גר בארמון. איך שמים לב למה שמישהו אחר מרגיש?",
    ],
    tf=[("המיילדות נקראו שפרה ופועה.",True),("בת פרעה מצאה את משה בתיבה על היאור.",True),("משה ברח מצרים לארץ כנען.",False),("הסנה נשרף לגמרי באש.",False)],
    nxt=None, prv="vayechi"),
]
NAME = {p["slug"]: p["name"] for p in P}

CSS = """
:root{--ink:#1F1A4D;--ink2:#4a4570;--canvas:#FBF7EE;--gold:#F4A23A;--gold-soft:#FFE7C2;--teal:#0F766E;--lilac:#ECE8FF;--line:#E8E1D2;--r:18px}
*{box-sizing:border-box}
body{margin:0;font-family:"Assistant","Noto Sans Hebrew",Arial,sans-serif;font-size:18px;line-height:1.65;color:var(--ink);background:var(--canvas)}
a{color:var(--teal)}
.top{position:sticky;top:0;z-index:5;background:rgba(251,247,238,.9);backdrop-filter:blur(10px);border-bottom:1px solid var(--line)}
.top .in{max-width:860px;margin:0 auto;padding:10px 20px;display:flex;align-items:center;justify-content:space-between}
.logo{display:flex;gap:8px;align-items:center;font-weight:800;font-size:22px;color:var(--ink);text-decoration:none}
.logo span{width:36px;height:36px;border-radius:11px;background:var(--ink);color:var(--gold);display:grid;place-items:center;font-size:18px}
.pill{background:var(--gold);color:var(--ink);font-weight:800;padding:8px 14px;border-radius:12px;text-decoration:none;font-size:16px}
main{max-width:860px;margin:0 auto;padding:24px 20px 60px}
.eyebrow{display:inline-block;background:var(--lilac);color:#5b4bd6;font-weight:800;font-size:14px;padding:4px 12px;border-radius:99px}
h1{font-size:38px;line-height:1.15;margin:12px 0 8px}
.lead{font-size:20px;color:var(--ink2);margin:0 0 18px}
.cta{display:flex;flex-wrap:wrap;gap:10px;margin:18px 0 8px}
.btn{display:inline-block;padding:14px 20px;border-radius:14px;font-weight:800;text-decoration:none;border:0;cursor:pointer;font-family:inherit;font-size:17px}
.btn.gold{background:var(--gold);color:var(--ink)}
.btn.line{background:#fff;color:var(--ink);border:2px solid var(--ink)}
.sheet{background:#fff;border:1px solid var(--line);border-radius:var(--r);padding:26px;margin-top:22px;box-shadow:0 10px 30px rgba(31,26,77,.06)}
.sheet h2{font-size:24px;margin:22px 0 8px}
.sheet h2:first-child{margin-top:0}
.sheet .hd{display:flex;justify-content:space-between;align-items:baseline;border-bottom:2px solid var(--ink);padding-bottom:8px;margin-bottom:14px}
.sheet .hd b{font-size:26px}
.sheet ol,.sheet ul{padding-inline-start:22px;margin:6px 0}
.sheet li{margin:6px 0}
.words{display:grid;gap:8px;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));margin:8px 0}
.words div{background:var(--gold-soft);border-radius:12px;padding:8px 12px;font-size:16px}
.tf li{display:flex;justify-content:space-between;gap:12px;align-items:center;border-bottom:1px dashed var(--line);padding:6px 0;list-style:none}
.tf{padding:0!important}
.tf .box{white-space:nowrap;font-size:15px;color:var(--ink2)}
.q{background:var(--lilac);border-radius:14px;padding:14px 16px;margin:8px 0}
.lines{height:64px;background:repeating-linear-gradient(to bottom,transparent 0 30px,#cfc8b8 30px 31px);margin-top:6px}
.key{font-size:14px;color:var(--ink2);margin-top:18px}
.promo{background:var(--ink);color:#fff;border-radius:24px;padding:26px;margin-top:30px}
.promo h2{margin:0 0 6px;color:#fff}
.promo p{color:#d9d4f2;margin:0 0 14px}
.nav{display:flex;justify-content:space-between;gap:10px;margin-top:26px;font-weight:700}
.small{font-size:14px;color:var(--ink2)}
footer{border-top:1px solid var(--line);padding:22px 20px;text-align:center;font-size:14px;color:var(--ink2)}
@media print{
  .top,.cta,.promo,.nav,footer,.noprint{display:none!important}
  body{background:#fff;font-size:15px}
  main{padding:0}
  .sheet{border:0;box-shadow:none;padding:0;margin:0}
  .q,.words div{border:1px solid #999;background:#fff}
}
"""

def esc(s): return html.escape(s, quote=True)

def page(p):
    url = f"{SITE}/parasha/{p['slug']}.html"
    title = f"פרשת {p['name']} לילדים – דף עבודה חינם להדפסה ושאלות לשולחן השבת | בשבילי"
    desc = f"פרשת {p['name']} בשפה פשוטה לילדים: סיפור הפרשה, מילון קטן, נכון או לא נכון ו־3 שאלות לשולחן השבת. דף אחד, חינם, להדפסה בשחור־לבן."
    story = "".join(f"<p>{esc(s)}</p>" for s in p["story"])
    words = "".join(f"<div><b>{esc(a)}</b> – {esc(b)}</div>" for a, b in p["words"])
    qs = "".join(f'<div class="q">{i+1}. {esc(q)}</div>' for i, q in enumerate(p["questions"]))
    tf = "".join(f'<li><span>{i+1}. {esc(t)}</span><span class="box">נכון ☐ &nbsp; לא נכון ☐</span></li>' for i, (t, _) in enumerate(p["tf"]))
    key = ", ".join(f"{i+1} – {'נכון' if a else 'לא נכון'}" for i, (_, a) in enumerate(p["tf"]))
    prv = f'<a href="/parasha/{p["prv"]}.html">→ פרשת {NAME[p["prv"]]}</a>' if p["prv"] else "<span></span>"
    nxt = f'<a href="/parasha/{p["nxt"]}.html">פרשת {NAME[p["nxt"]]} ←</a>' if p["nxt"] else '<a href="/packs">כל ספר שמות בחבילה ←</a>'
    ld = {
      "@context": "https://schema.org", "@type": "LearningResource",
      "name": f"פרשת {p['name']} לילדים – דף עבודה להדפסה", "description": desc,
      "inLanguage": "he", "isAccessibleForFree": True, "url": url,
      "educationalLevel": "כיתות ב׳–ד׳", "learningResourceType": "worksheet",
      "publisher": {"@type": "Organization", "name": "בשבילי", "url": SITE + "/"},
    }
    return f"""<!doctype html>
<html lang="he" dir="rtl">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>{esc(title)}</title>
<meta name="description" content="{esc(desc)}">
<link rel="canonical" href="{url}">
<meta property="og:type" content="article">
<meta property="og:locale" content="he_IL">
<meta property="og:url" content="{url}">
<meta property="og:title" content="{esc(f'פרשת {p["name"]} לילדים – דף חינם להדפסה')}">
<meta property="og:description" content="{esc(desc)}">
<meta property="og:image" content="{SITE}/og-packs.png">
<meta name="twitter:card" content="summary_large_image">
<link rel="icon" href="/icon.svg">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Assistant:wght@400;600;800&display=swap" rel="stylesheet">
<script type="application/ld+json">{json.dumps(ld, ensure_ascii=False)}</script>
<style>{CSS}</style>
</head>
<body>
<header class="top"><div class="in">
  <a class="logo" href="/packs"><span>✦</span>בשבילי</a>
  <a class="pill" href="/packs">חבילות מ־29 ₪</a>
</div></header>
<main>
  <span class="eyebrow">פרשת השבוע · {esc(p['date'])}</span>
  <h1>פרשת {esc(p['name'])} לילדים</h1>
  <p class="lead">{esc(p['lead'])}</p>
  <div class="cta">
    <button class="btn gold" type="button" onclick="window.print()">להדפיס את הדף</button>
    <a class="btn line" href="/packs">דפים לכל ספר שמות</a>
  </div>
  <p class="small noprint">דף אחד, חינם, בלי הרשמה. מתאים לכיתות ב׳–ד׳, ואפשר לקרוא יחד גם עם קטנים יותר.</p>

  <article class="sheet">
    <div class="hd"><b>פרשת {esc(p['name'])}</b><span class="small">שם: ____________</span></div>
    <h2>הסיפור בקצרה</h2>
    {story}
    <h2>מילון קטן</h2>
    <div class="words">{words}</div>
    <h2>נכון או לא נכון?</h2>
    <ul class="tf">{tf}</ul>
    <h2>שאלות לשולחן השבת</h2>
    {qs}
    <p class="small">את השאלות האלה עונים בעל פה, בסעודה.</p>
    <h2>מה הכי הפתיע אותי בפרשה?</h2>
    <div class="lines"></div>
    <p class="key">תשובות לנכון או לא נכון: {esc(key)}.</p>
  </article>

  <section class="promo">
    <h2>רוצים דף כזה בכל שבת, בלי לחפש?</h2>
    <p>חבילת ספר שמות: 11 פרשות, דף קריאה עם פסוקים בניקוד מלא ודף פעילות לכל פרשה, ומפתח תשובות. פרשת שמות המלאה, 5 עמודים, חינם.</p>
    <div class="cta" style="margin:0">
      <a class="btn gold" href="/samples/sample-shemot.pdf">פרשת שמות המלאה חינם</a>
      <a class="btn line" href="/packs">לחבילות</a>
    </div>
  </section>

  <nav class="nav">{prv}{nxt}</nav>
</main>
<footer>
  בשבילי · דפי עבודה להדפסה · <a href="/parasha/index.html">כל הפרשות</a> · <a href="/terms.html">תנאי שימוש</a> · <a href="/privacy.html">פרטיות</a> · <a href="/accessibility.html">נגישות</a><br>
  הדפים נכתבים בעזרת כלי AI. מצאתם טעות? כתבו לנו בוואטסאפ.
</footer>
</body>
</html>
"""

def index():
    items = "".join(f'<li><a href="/parasha/{p["slug"]}.html"><b>פרשת {esc(p["name"])}</b></a> · {esc(p["date"])}<br><span class="small">{esc(p["lead"])}</span></li>' for p in P)
    return f"""<!doctype html>
<html lang="he" dir="rtl">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>פרשת השבוע לילדים – דפי עבודה חינם להדפסה | בשבילי</title>
<meta name="description" content="דף פרשת שבוע חינם לכל שבת: הסיפור בשפה פשוטה, מילון קטן, נכון או לא נכון ושאלות לשולחן השבת. להדפסה בשחור־לבן.">
<link rel="canonical" href="{SITE}/parasha/index.html">
<link rel="icon" href="/icon.svg">
<link href="https://fonts.googleapis.com/css2?family=Assistant:wght@400;600;800&display=swap" rel="stylesheet">
<style>{CSS} .list li{{margin:14px 0;list-style:none;background:#fff;border:1px solid var(--line);border-radius:14px;padding:14px 16px}} .list{{padding:0}}</style>
</head>
<body>
<header class="top"><div class="in">
  <a class="logo" href="/packs"><span>✦</span>בשבילי</a>
  <a class="pill" href="/packs">חבילות מ־29 ₪</a>
</div></header>
<main>
  <span class="eyebrow">חינם בכל שבוע</span>
  <h1>פרשת השבוע לילדים</h1>
  <p class="lead">דף אחד לכל שבת: הסיפור בשפה פשוטה, מילון קטן, נכון או לא נכון ושאלות לשולחן השבת.</p>
  <ul class="list">{items}</ul>
  <section class="promo">
    <h2>כל ספר שמות בקובץ אחד</h2>
    <p>11 פרשות, דף קריאה ודף פעילות לכל פרשה, מפתח תשובות. פרשת שמות המלאה חינם.</p>
    <div class="cta" style="margin:0"><a class="btn gold" href="/samples/sample-shemot.pdf">פרשת שמות חינם</a><a class="btn line" href="/packs">לחבילות</a></div>
  </section>
</main>
<footer>בשבילי · <a href="/terms.html">תנאי שימוש</a> · <a href="/privacy.html">פרטיות</a> · <a href="/accessibility.html">נגישות</a></footer>
</body>
</html>
"""

os.makedirs(OUT, exist_ok=True)
for p in P:
    open(os.path.join(OUT, p["slug"] + ".html"), "w").write(page(p))
open(os.path.join(OUT, "index.html"), "w").write(index())
print("ok", [p["slug"] for p in P])
