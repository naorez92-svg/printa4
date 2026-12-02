// ---------------- weekly content planner ("מה לפרסם השבוע") – fully offline ----------------
// Seeded by the week number; per-card "רעיון אחר" + "✓ פורסם" kept in localStorage (Store = try/catch).
// Every string a card can show goes through the copy guard (see Planner.auditList + bankAudit).
const KEY_PLANNER = 'hani.planner.v1';
const PL_DAYS = ['ראשון', 'שני', 'שלישי', 'רביעי', 'חמישי', 'שישי', 'שבת'];
const PL_FMT = { reel: 'ריל', story: 'סטורי', post: 'פוסט', car: 'קרוסלה' };
const PL_TIP_FACTS = '1080p 30fps 4K'; // the only numbers the planner may print: camera settings, not claims
const PL_TIPS = [
  'צלמי לאורך (אנכי), עם הגב לקיר והפנים לאור.',
  'אור: ליד חלון ביום, או טבעת אור מול הפנים – לא מאחור.',
  'הגדרות מצלמה: 1080p ו-30fps. לא 4K – זה רק מאט את העריכה.',
  'טלפון על מעמד (או על ערימת ספרים) – ככה התמונה לא רועדת.',
  'התחילי לצלם כמה שניות לפני, והמשיכי כמה שניות אחרי. יהיה ממה לחתוך.',
  'רקע נקי: מגבת בהירה מאחורי הראש, בלי בלגן בפריים.',
  'נגבי את עדשת המצלמה לפני שמתחילים – זה עושה הבדל ענק.',
];
const PL_BASE_TAGS = ['#הארכתריסים', '#ריסים', '#lashextensions', '#lashartist', '#lashes', '#מבטמושלם'];
// a: angle, f: format, t: idea (one line), s: 3 shots, h: hook, c: caption starter, g: 2 angle tags, r: recipe for "צלמי עכשיו", n: note
const PL_IDEAS = [
  { a: 'reuse', f: 'reel', r: 'auto', t: 'ריל מהחומרים שכבר העלית – העורכת בוחרת את הרגעים', s: ['פתחי את הגלריה ובחרי סרטונים מהטיפולים האחרונים', 'הוסיפי תמונת לפני ותמונת אחרי, אם יש', 'הקישי "צרי ריל" ושמרי את הגרסה שאהבת'], h: ['המבט', 'שחיכית לו'], c: 'עוד טיפול, עוד מבט חדש ✨\nשלחי הודעה לקביעת תור', g: ['#lashesoninstagram', '#ריסיםבהתאמהאישית'] },
  { a: 'reuse', f: 'reel', r: 'beat_sync', t: 'ריל קצבי על הביט מהסרטונים שכבר יש לך בגלריה', s: ['בחרי סרטונים קצרים מכמה טיפולים שונים', 'הוסיפי תקריב של התוצאה בסוף', 'בסגנון בחרי "קצב על הביט"'], h: ['ככה נראה', 'יום עבודה אצלי'], c: 'ככה נראה יום עבודה אצלי 🎬\nאיזה מבט הכי אהבת? כתבי בתגובות', g: ['#lashinspo', '#beauty'] },
  { a: 'reuse', f: 'reel', r: 'pov', t: 'ריל POV מטיפול שכבר צילמת – מנקודת המבט של הלקוחה', s: ['בחרי סרטון של התחלת הטיפול', 'הוסיפי כמה רגעים מהתהליך', 'סיימי בסרטון של התוצאה'], h: ['POV: הגעת עייפה', 'ויצאת עם מבט חדש'], c: 'הגעת עייפה, יצאת עם מבט חדש 🤍\nשלחי הודעה לקביעת תור', g: ['#זמןלעצמי', '#lashinspo'] },
  { a: 'ba', f: 'reel', r: 'ba_reveal', t: 'לפני ואחרי של אותה עין – בלי מילים מיותרות', s: ['קלוז־אפ של העין לפני, באור מהחלון', 'כמה שניות של הפינצטה בעבודה', 'אותה זווית בסוף – העין נפתחת לאט'], h: ['אותה עין.', 'רק אחרי.'], c: 'לפני ← אחרי ✨\nאיזה מבט את אוהבת יותר? כתבי בתגובות 👇', g: ['#לפניאחרי', '#beforeandafter'] },
  { a: 'ba', f: 'post', r: null, t: 'פוסט לפני/אחרי מהטיפול האחרון', s: ['תמונה של העין לפני, באור טוב', 'תמונה של אותה עין אחרי, מאותה זווית בדיוק', 'אם יש אישור מהלקוחה – גם תמונה רחבה יותר'], h: ['ההבדל', 'מדבר בעד עצמו'], c: 'ההבדל מדבר בעד עצמו 🤍\nרוצה לשמוע איזה סגנון יתאים לך? שלחי הודעה', g: ['#לפניאחרי', '#beforeandafter'], n: 'אחרי שתיצרי ריל, תמצאי במסך התוצאה גם "פוסט לפני/אחרי" מוכן.' },
  { a: 'ba', f: 'reel', r: 'ba_reveal', t: 'חשיפה איטית: הריסים הקודמים, ואז העין נפתחת', s: ['עין סגורה עם הריסים לפני הטיפול', 'תנועת מברשת עדינה על הריסים החדשים', 'העין נפתחת לאט ומסתכלת למצלמה'], h: ['חכי לרגע', 'שהעין נפתחת'], c: 'חכי לסוף 👀\nשמרי את הסרטון לפעם הבאה שתרצי מבט חדש', g: ['#לפניאחרי', '#eyelashextensions'] },
  { a: 'asmr', f: 'reel', r: 'calm_process', t: 'תהליך רגוע בסאונד מקורי (ASMR)', s: ['קלוז־אפ של הפינצטה מרימה ריס', 'יד יציבה מניחה ריס – בלי מוזיקה, רק סאונד', 'תקריב של השורה מתמלאת'], h: ['רגע של שקט', 'ריס אחרי ריס'], c: 'רגע של שקט 🤍\nמי עוד נרגעת מלראות את זה? הגבירי סאונד', g: ['#asmr', '#lashasmr'] },
  { a: 'asmr', f: 'reel', r: 'cinematic', t: 'קלוז־אפ סינמטי של הידיים בעבודה', s: ['הפינצטות מסודרות על המגש, צילום מלמעלה', 'תנועה איטית של היד לכיוון העין', 'תקריב של ריס נכנס למקום'], h: ['סבלנות', 'של פינצטה'], c: 'כל ריס במקום שלו ✨\nתייגי חברה שאוהבת לראות פרטים קטנים', g: ['#asmr', '#lashartistry'] },
  { a: 'asmr', f: 'reel', r: 'speed_ramp', t: 'כל הטיפול על מהיר – מההתחלה ועד הסוף', s: ['טלפון על מעמד מעל המיטה, מצלמים את כל הטיפול', 'עוד כמה שניות בהתחלה, לפני שמתחילים', 'תקריב של התוצאה בסוף, בלי למהר'], h: ['ככה נבנה', 'מבט'], c: 'ככה זה נראה מההתחלה ועד הסוף 🎬\nשאלות על התהליך? כתבי לי בתגובות', g: ['#timelapse', '#lashprocess'] },
  { a: 'myth', f: 'reel', r: 'myth_truth', t: 'מיתוס או אמת: "זה רק לכלות"', s: ['תקריב של מראה עדין ויומיומי שעשית', 'כמה שניות של העבודה בתקריב', 'העין נפתחת – מבט רגיל ליום רגיל'], h: ['זה רק לכלות?', 'מיתוס'], c: 'מיתוס: זה רק לכלות.\nאמת: גם ליום רגיל לגמרי 🤍\nאיזה מראה את אוהבת?', g: ['#מיתוסאואמת', '#lashtips'] },
  { a: 'myth', f: 'story', r: null, t: 'סטורי עם סטיקר חידון: מיתוס או אמת', s: ['תמונה של עבודה שלך כרקע', 'סטיקר חידון עם שאלה שלקוחות שואלות אותך', 'בסטורי הבא – התשובה שלך, במילים שלך'], h: ['מיתוס או אמת?', 'בואי נבדוק'], c: 'מיתוס או אמת? הצביעי בסטיקר 👆', g: ['#מיתוסאואמת', '#lashtips'], n: 'כתבי רק תשובה שאת בטוחה בה מהניסיון שלך.' },
  { a: 'myth', f: 'reel', r: 'myth_truth', t: 'מיתוס או אמת: "זה תמיד נראה מוגזם"', s: ['תקריב של מראה עדין במיוחד', 'הפינצטה בעבודה, כמה שניות', 'עין פותחת לאט בסוף – עדין וטבעי למראה'], h: ['זה תמיד', 'נראה מוגזם?'], c: 'מיתוס: זה תמיד נראה מוגזם.\nאמת: את בוחרת כמה עדין 🤍', g: ['#מיתוסאואמת', '#naturallashes'] },
  { a: 'poll', f: 'reel', r: 'this_or_that', t: 'זה או זה: מראה עדין או מראה מלא?', s: ['סרטון או תמונה של מראה עדין', 'סרטון או תמונה של מראה מלא יותר', 'בסוף שאלה על המסך: מה את בוחרת?'], h: ['עדין או מלא?', 'מה את בוחרת?'], c: 'עדין או מלא? 🤍\nכתבי בתגובות: עדין / מלא', g: ['#זהאוזה', '#lashstyles'] },
  { a: 'poll', f: 'story', r: null, t: 'סטורי סקר: איזה מראה מתאים לאירוע?', s: ['שתי תמונות של סגנונות שעשית', 'סטיקר סקר עם שתי אפשרויות', 'למחרת – סטורי עם התוצאות'], h: ['איזה מראה', 'את בוחרת?'], c: 'איזה מראה את בוחרת? הצביעי 👇', g: ['#זהאוזה', '#lashstyles'] },
  { a: 'poll', f: 'car', r: null, t: 'קרוסלה: סגנונות שונים – איזה הכי שלך?', s: ['תמונה ברורה של כל סגנון, באותו אור', 'שקופית לכל סגנון עם השם שלו', 'שקופית סיום: כתבי בתגובות איזה מספר'], h: ['איזה מבט', 'הכי שלך?'], c: 'איזה מבט הכי שלך? 👉 החליקי וכתבי בתגובות', g: ['#זהאוזה', '#lashinspo'], n: 'רק סגנונות שאת באמת עושה, מתמונות של עבודות שלך.' },
  { a: 'bts', f: 'reel', r: 'beat_sync', t: 'מאחורי הקלעים: מכינים את העמדה לבוקר', s: ['המיטה והמגבת הנקייה, צילום רחב', 'סידור הפינצטות והמגש בתקריב', 'הדלקת המנורה – והעמדה מוכנה'], h: ['ככה מתחיל', 'בוקר אצלי'], c: 'ככה מתחיל אצלי בוקר של עבודה ☕\nמה הדבר הראשון שאת עושה בבוקר?', g: ['#מאחוריהקלעים', '#behindthescenes'] },
  { a: 'bts', f: 'story', r: null, t: 'סטורי מהעמדה: הכלים שאיתם את עובדת', s: ['תמונה של המגש עם הכלים', 'תקריב של המברשות והפינצטות', 'סטיקר שאלה: מה מעניין אותך לדעת?'], h: ['הכלים', 'של המקצוע'], c: 'הכלים שאיתם אני עובדת ✨ שאלות? כתבי לי', g: ['#מאחוריהקלעים', '#lashtools'] },
  { a: 'bts', f: 'car', r: null, t: 'קרוסלה: ככה נראה טיפול אצלי, שלב אחר שלב', s: ['תמונה של העמדה מוכנה', 'תמונה של הידיים בעבודה (בלי פנים של לקוחה)', 'תמונה של התוצאה בסוף'], h: ['ככה נראה', 'טיפול אצלי'], c: 'ככה נראה טיפול אצלי, שלב אחר שלב 👉 החליקי', g: ['#מאחוריהקלעים', '#lashprocess'], n: 'אחרי שתיצרי ריל, במסך התוצאה יש גם "קרוסלה" מוכנה מאותם קבצים.' },
  { a: 'care', f: 'car', r: null, t: 'קרוסלה: איך שומרים על הריסים אחרי הטיפול', s: ['שקופית פתיחה: תמונה של עבודה שלך', 'שקופית לכל טיפ: לא לשפשף את העיניים, לסרק בעדינות', 'שקופית סיום: שאלות? שלחי הודעה'], h: ['ככה שומרים', 'על הריסים'], c: 'שמרי את הפוסט הזה 📌\nההנחיות שאני נותנת אחרי טיפול, שמורות לך כאן', g: ['#lashcare', '#טיפיםלריסים'], n: 'כתבי רק את ההנחיות שאת נותנת בפועל ללקוחות.' },
  { a: 'care', f: 'story', r: null, t: 'סטורי: טיפ קטן לשמירה על הריסים', s: ['תקריב של מברשת ריסים נקייה', 'הדגמה עדינה של סירוק הריסים', 'טקסט על המסך: לא לשפשף את העיניים 🙏'], h: ['טיפ קטן', 'לריסים יפים'], c: 'טיפ קטן: לא לשפשף את העיניים, ולסרק בעדינות עם מברשת נקייה 🤍', g: ['#lashcare', '#טיפיםלריסים'] },
  { a: 'care', f: 'post', r: null, t: 'פוסט: "מה עושים אחרי הטיפול?" – ההנחיות שלך בקצרה', s: ['תמונה נקייה של עבודה שלך', 'כתבי את ההנחיות שלך בכיתוב, בשורות קצרות', 'בסוף: שאלות? שלחי הודעה'], h: ['מה עושים', 'אחרי הטיפול?'], c: 'מה עושים אחרי הטיפול? 🤍\nלא לשפשף את העיניים, לסרק בעדינות.\nשאלות? שלחי הודעה', g: ['#lashcare', '#טיפיםלריסים'], n: 'הנחיות כלליות בלבד – בלי הבטחות ובלי עצות רפואיות.' },
  { a: 'story', f: 'story', r: null, t: 'למה התחלתי – הסיפור שלך בכמה משפטים', s: ['תמונה שלך בעמדה (או רק הידיים)', 'תמונה מההתחלה, אם יש לך', 'תמונה של עבודה עדכנית'], h: ['למה התחלתי', 'לעשות ריסים'], c: 'למה התחלתי? ✨\n[כתבי כאן במילים שלך]', g: ['#הסיפורשלי', '#lashartist'], n: 'רק הסיפור האמיתי שלך – גם קצר זה מעולה.' },
  { a: 'story', f: 'reel', r: 'pov', t: 'POV: יום עבודה בעמדה שלך', s: ['קפה ומפתחות – יציאה מהבית', 'פתיחת העמדה וסידור הכלים', 'תקריב של עבודה – בלי פנים של לקוחה'], h: ['POV: יום עבודה', 'בעמדה שלי'], c: 'יום עבודה בעמדה שלי ✨\nמה מעניין אותך לראות מאחורי הקלעים?', g: ['#הסיפורשלי', '#dayinmylife'] },
  { a: 'story', f: 'post', r: null, t: 'פוסט: מה את הכי אוהבת בעבודה שלך', s: ['תמונה שלך בעבודה, או של הידיים', 'כתבי את התשובה במילים שלך', 'סיימי בשאלה לעוקבות'], h: ['מה אני הכי', 'אוהבת בעבודה'], c: 'הדבר שאני הכי אוהבת בעבודה שלי? ✨\n[כתבי במילים שלך]\nומה את אוהבת בטיפול?', g: ['#הסיפורשלי', '#lashartist'] },
];
// seasonal: {H} = the holiday's name (passed to the guard as a fact: "ראש השנה" holds a banned token)
const PL_SEASON_IDEAS = [
  { a: 'season', f: 'reel', r: 'pov', t: 'לקראת {H}: ריל של מבט חגיגי', s: ['פינה בעמדה עם קישוט קטן של החג', 'כמה שניות של העבודה בתקריב', 'העין נפתחת לאט – מבט חגיגי'], h: ['לקראת {H}', 'המבט מוכן?'], c: 'לקראת {H} ✨\nרוצה להגיע לחג עם מבט חדש? שלחי הודעה לתיאום', g: ['#חג', '#lashinspo'] },
  { a: 'season', f: 'story', r: null, t: 'סטורי: מי מגיעה לפני {H}? סטיקר שאלה', s: ['תמונה של עבודה שלך עם אווירת חג', 'סטיקר שאלה: איזה מראה את רוצה לחג?', 'שתפי תשובות בסטורי הבא'], h: ['מגיעה לפני', '{H}?'], c: 'מגיעה לפני {H}? שלחי הודעה 🤍', g: ['#חג', '#זמןלעצמי'] },
];
const PL_SUMMER_IDEAS = [
  { a: 'season', f: 'reel', r: 'pov', t: 'עונת החתונות: מבט לאירוע בלי מסקרה', s: ['תקריב של מראה חגיגי שעשית', 'כמה שניות של העבודה', 'העין נפתחת – מוכנה לאירוע'], h: ['עונת האירועים', 'כבר כאן'], c: 'עונת האירועים כבר כאן ✨\nרוצה מבט מוכן לאירוע הבא? שלחי הודעה', g: ['#עונתהחתונות', '#bridallashes'] },
  { a: 'season', f: 'reel', r: 'beat_sync', t: 'קיץ, ים, ובלי מסקרה', s: ['תקריב של התוצאה באור טבעי', 'כמה שניות של העבודה', 'סיום: עין נפתחת מול החלון'], h: ['קיץ, ים,', 'ובלי מסקרה'], c: 'קיץ, ים, ובלי מסקרה ☀️\nשלחי הודעה לקביעת תור', g: ['#קיץ', '#summerlashes'] },
];
// Hebrew holidays (first full day, Israel), 2026–2028 + early 2029; [y, m, d, name, days it lasts]
const PL_HOLIDAYS = [
  [2026, 2, 2, 'ט"ו בשבט', 1], [2026, 3, 3, 'פורים', 1], [2026, 4, 2, 'פסח', 7], [2026, 5, 22, 'שבועות', 1], [2026, 9, 12, 'ראש השנה', 2], [2026, 9, 26, 'סוכות', 7], [2026, 12, 5, 'חנוכה', 8],
  [2027, 1, 23, 'ט"ו בשבט', 1], [2027, 3, 23, 'פורים', 1], [2027, 4, 22, 'פסח', 7], [2027, 6, 11, 'שבועות', 1], [2027, 10, 2, 'ראש השנה', 2], [2027, 10, 16, 'סוכות', 7], [2027, 12, 25, 'חנוכה', 8],
  [2028, 2, 12, 'ט"ו בשבט', 1], [2028, 3, 12, 'פורים', 1], [2028, 4, 11, 'פסח', 7], [2028, 5, 31, 'שבועות', 1], [2028, 9, 21, 'ראש השנה', 2], [2028, 10, 5, 'סוכות', 7], [2028, 12, 13, 'חנוכה', 8],
  [2029, 1, 31, 'ט"ו בשבט', 1], [2029, 3, 1, 'פורים', 1],
];
const PL_DAY_MS = 86400000;
const plDayNum = (d) => Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / PL_DAY_MS); // local calendar day → integer

const Planner = {
  now: null, // test hook: a Date to plan for
  fill(s, H) { return H ? String(s).split('{H}').join(H) : String(s); },
  materialize(idea, H) {
    const f = (s) => this.fill(s, H);
    return { a: idea.a, f: idea.f, r: idea.r, t: f(idea.t), s: idea.s.map(f), h: idea.h.map(f), c: f(idea.c), g: idea.g, n: idea.n ? f(idea.n) : '', facts: H || '' };
  },
  // the holiday worth posting about this week: from 3 weeks before until its last day
  holidayFor(day) {
    for (const [y, m, d, name, len] of PL_HOLIDAYS) {
      const h = Math.floor(Date.UTC(y, m - 1, d) / PL_DAY_MS);
      if (day >= h - 21 && day <= h + len - 1) return name;
    }
    return null;
  },
  today() { return this.now ? new Date(this.now) : new Date(); },
  state() { const s = Store.get(KEY_PLANNER, null); return s && typeof s === 'object' && s.weeks ? s : { weeks: {}, shabbat: false }; },
  saveState(st) {
    const keys = Object.keys(st.weeks).sort(); while (keys.length > 6) delete st.weeks[keys.shift()]; // keep a few recent weeks only
    Store.set(KEY_PLANNER, st);
  },
  // build this week's plan (deterministic for week + alt counters)
  build() {
    const now = this.today(), today = plDayNum(now);
    const sun = today - now.getDay(), week = Math.floor((sun + 3) / 7); // epoch day 0 = Thursday → +3 aligns weeks on Sunday
    const st = this.state(), wk = String(sun), ws = st.weeks[wk] || { alt: {}, done: {} };
    const rng = RNG.make((week * 2654435761) >>> 0);
    const nDays = st.shabbat ? 7 : 6;
    const H = this.holidayFor(today + 3) || this.holidayFor(today);
    const month = now.getMonth() + 1;
    const seasonal = H ? PL_SEASON_IDEAS.map((i) => this.materialize(i, H)) : (month >= 6 && month <= 8 ? PL_SUMMER_IDEAS.map((i) => this.materialize(i)) : []);
    const byAngle = {};
    for (const i of PL_IDEAS) (byAngle[i.a] = byAngle[i.a] || []).push(this.materialize(i));
    if (seasonal.length) byAngle.season = seasonal;
    // every week: reuse + before/after + process; then a seeded mix of the rest (seasonal first when it's the season)
    const extra = RNG.shuffle(rng, ['myth', 'poll', 'bts', 'care', 'story']);
    if (seasonal.length) extra.unshift('season');
    const angles = RNG.shuffle(rng, ['reuse', 'ba', 'asmr', ...extra.slice(0, nDays - 3)]);
    const spare = extra.slice(nDays - 3);
    const used = new Set();
    // default picks balance the formats (a reel-heavy week still gets a post / carousel / story);
    // they depend only on the week, so "רעיון אחר" on one card never moves another
    const fc = { reel: 0, story: 0, post: 0, car: 0 };
    const shuffled = angles.map((a) => RNG.shuffle(rng, byAngle[a].slice()));
    const nf = (d) => new Set(shuffled[d].map((i) => i.f)).size;
    const order = angles.map((_, d) => d).sort((x, y) => nf(x) - nf(y) || x - y); // reel-only angles first, flexible ones fill the gaps
    const owns = [];
    for (const d of order) {
      const own = shuffled[d];
      const score = (i) => (i.f === 'reel' ? (fc.reel >= 3 ? 9 : 0) + fc.reel * 0.5 : fc[i.f] * 2 + fc.story + fc.post + fc.car);
      let best = 0; for (let j = 1; j < own.length; j++) if (score(own[j]) < score(own[best])) best = j;
      const pick = own.splice(best, 1)[0]; fc[pick.f]++;
      owns[d] = [pick, ...own];
    }
    const cards = angles.map((a, day) => {
      const own = owns[day];
      const others = spare.flatMap((x) => byAngle[x]);
      const cands = [...own, ...others];
      const alt = (ws.alt && ws.alt[day]) | 0;
      let k = alt % cands.length, idea = cands[k];
      for (let tries = 0; tries < cands.length && used.has(idea.t); tries++) { k = (k + 1) % cands.length; idea = cands[k]; }
      used.add(idea.t);
      const base = RNG.shuffle(RNG.derive(week, day + 1), PL_BASE_TAGS.slice()).slice(0, 3);
      const tags = [...new Set([...base, ...idea.g, ...PL_BASE_TAGS])].slice(0, 5);
      return { day, dayNum: sun + day, name: PL_DAYS[day], date: new Date((sun + day) * PL_DAY_MS), today: sun + day === today, idea, tags, done: !!(ws.done && ws.done[day]), n: cands.length };
    });
    return { week, key: wk, holiday: H, shabbat: !!st.shabbat, cards, done: cards.filter((c) => c.done).length };
  },
  mutate(fn) {
    const st = this.state(), wk = this.build().key;
    const ws = st.weeks[wk] || (st.weeks[wk] = { alt: {}, done: {} });
    ws.alt = ws.alt || {}; ws.done = ws.done || {};
    fn(ws, st); this.saveState(st);
  },
  another(day) { this.mutate((ws) => { ws.alt[day] = ((ws.alt[day] | 0) + 1) % 997; ws.done[day] = 0; }); },
  toggleDone(day) { this.mutate((ws) => { ws.done[day] = ws.done[day] ? 0 : 1; }); },
  setShabbat(on) { this.mutate((ws, st) => { st.shabbat = !!on; }); },
  // every string the planner can show, with the facts each may use (for bankAudit)
  auditList() {
    const out = [];
    const add = (i) => {
      for (const s of [i.t, ...i.s, i.n].filter(Boolean)) out.push({ kind: 'text', s, facts: i.facts });
      out.push({ kind: 'hook', s: i.h, facts: i.facts });
      out.push({ kind: 'cap', s: i.c, facts: i.facts });
      for (const t of i.g) out.push({ kind: 'tag', s: t });
      if (i.s.length !== 3) out.push({ kind: 'bad', s: 'shots≠3: ' + i.t });
      if (!PL_FMT[i.f]) out.push({ kind: 'bad', s: 'format: ' + i.t });
      if (i.r && i.r !== 'auto' && !RECIPES[i.r]) out.push({ kind: 'bad', s: 'recipe: ' + i.r });
    };
    for (const i of PL_IDEAS) add(this.materialize(i));
    for (const i of PL_SUMMER_IDEAS) add(this.materialize(i));
    for (const H of new Set(PL_HOLIDAYS.map((h) => h[3]))) for (const i of PL_SEASON_IDEAS) add(this.materialize(i, H));
    for (const t of PL_BASE_TAGS) out.push({ kind: 'tag', s: t });
    for (const s of PL_TIPS) out.push({ kind: 'text', s, facts: PL_TIP_FACTS });
    return out;
  },
  summary() {
    const p = this.build();
    return { week: p.week, key: p.key, holiday: p.holiday, shabbat: p.shabbat, done: p.done,
      cards: p.cards.map((c) => ({ day: c.day, name: c.name, today: c.today, done: c.done, angle: c.idea.a, format: c.idea.f, recipe: c.idea.r, idea: c.idea.t, shots: c.idea.s, hook: c.idea.h, caption: c.idea.c, tags: c.tags })) };
  },
};

const PlannerUI = {
  from: 'upload', inited: false,
  init() {
    if (this.inited) return; this.inited = true;
    for (const id of ['ideasBtn', 'ideasBtn2']) { const b = $(id); if (b) b.addEventListener('click', () => this.open()); }
    $('plBack').addEventListener('click', () => this.close());
    $('plBack2').addEventListener('click', () => this.close());
    const ul = $('plTips'); for (const t of PL_TIPS) ul.append(this.el('li', null, t));
    $('plShabbat').addEventListener('change', (e) => { Planner.setShabbat(e.target.checked); this.render(); });
  },
  open() {
    this.from = S.screen === 'result' ? 'result' : 'upload';
    UI.show('ideas'); this.render();
  },
  close() { UI.show(this.from === 'result' && S.lastBlobs ? 'result' : 'upload'); },
  shootNow(recipe) {
    const r = recipe && recipe !== 'auto' && RECIPES[recipe] ? recipe : 'auto';
    const radio = document.querySelector(`input[name=style][value="${r}"]`);
    if (radio) radio.checked = true;
    OPTS.recipe = r;
    UI.show('upload');
    const det = document.querySelector('details.opts'); if (det && r !== 'auto') det.open = true;
    const lbl = radio && radio.nextElementSibling ? radio.nextElementSibling.textContent : '';
    UI.toast(r === 'auto' ? 'בחרי סרטונים ותמונות מהגלריה' : `נבחר סגנון: ${lbl}. עכשיו בחרי סרטונים`);
    requestAnimationFrame(() => { try { $('pickBtn').scrollIntoView({ block: 'center', behavior: 'smooth' }); } catch (_) {} });
  },
  async copy(text) {
    try { await navigator.clipboard.writeText(text); UI.toast('הועתק ✓'); } catch (_) { UI.toast('סמני והעתיקי ידנית'); }
  },
  el(tag, cls, text) { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; },
  render() {
    const p = Planner.build();
    $('plShabbat').checked = p.shabbat;
    const n = p.cards.length;
    $('plProgTxt').textContent = p.done ? `פורסמו ${p.done} מתוך ${n} 💪` : `עדיין לא פורסם כלום – נתחיל מהיום?`;
    $('plProg').style.width = `${Math.round((p.done / n) * 100)}%`;
    $('plProgBar').setAttribute('aria-valuenow', String(p.done)); $('plProgBar').setAttribute('aria-valuemax', String(n));
    $('plHoliday').hidden = !p.holiday; $('plHoliday').textContent = p.holiday ? `${p.holiday === 'חנוכה' ? '🕎' : '✨'} ${p.holiday}: יש בתוכנית רעיון לחג` : '';
    const box = $('plCards'); box.textContent = '';
    for (const c of p.cards) box.appendChild(this.card(c));
  },
  card(c) {
    const i = c.idea, E = this.el.bind(this);
    const art = E('article', 'pcard' + (c.done ? ' done' : '') + (c.today ? ' today' : ''));
    art.dataset.day = String(c.day);
    const hd = E('div', 'phd');
    const dd = c.date; const dstr = `${dd.getUTCDate()}.${dd.getUTCMonth() + 1}`;
    hd.append(E('span', 'pday', `${c.name} · ${dstr}${c.today ? ' · היום' : ''}`), E('span', 'pfmt f-' + i.f, PL_FMT[i.f]));
    art.append(hd, E('p', 'pidea', i.t));
    art.append(E('p', 'plbl', '🎥 מה לצלם'));
    const ol = E('ol', 'pshots'); for (const s of i.s) ol.append(E('li', null, s)); art.append(ol);
    const hk = E('p', 'phook'); hk.append(E('b', null, i.f === 'post' || i.f === 'car' ? 'כותרת: ' : 'פתיח: '), document.createTextNode(i.h.join(' '))); art.append(hk);
    if (i.n) art.append(E('p', 'pnote', i.n));
    const det = E('details', 'pcap'); det.append(E('summary', null, '✍️ כיתוב + 5 האשטגים'));
    const capText = `${i.c}\n\n${c.tags.join(' ')}`;
    det.append(E('p', 'pcapt', capText));
    const cp = E('button', 'mini', 'העתקת הכיתוב'); cp.type = 'button'; cp.addEventListener('click', () => this.copy(capText)); det.append(cp);
    art.append(det);
    const row = E('div', 'pact');
    if (i.r) { const b = E('button', 'secondary sm pgo', i.a === 'reuse' ? '🎬 ליצירה מהחומרים' : '🎬 צלמי עכשיו'); b.type = 'button'; b.addEventListener('click', () => this.shootNow(i.r)); row.append(b); }
    const alt = E('button', 'ghost palt', '↻ רעיון אחר'); alt.type = 'button';
    alt.addEventListener('click', () => { Planner.another(c.day); this.render(); const n = document.querySelector(`.pcard[data-day="${c.day}"]`); if (n) n.classList.add('flash'); });
    const dn = E('button', 'pdone' + (c.done ? ' on' : ''), c.done ? '✓ פורסם' : 'סימון: פורסם'); dn.type = 'button'; dn.setAttribute('aria-pressed', c.done ? 'true' : 'false');
    dn.addEventListener('click', () => { Planner.toggleDone(c.day); this.render(); });
    row.append(alt, dn); art.append(row);
    return art;
  },
};
