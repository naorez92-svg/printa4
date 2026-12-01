# Hani Lashes – עורכת ריל אוטומטית

אפליקציית דפדפן (קובץ אחד) שמקבלת סרטונים/תמונות של טיפול ריסים ומפיקה ריל 9:16 מוכן לאינסטגרם/טיקטוק.
הכול רץ במכשיר של המשתמשת – הסרטונים לא נשלחים לשום שרת.

- `public/index.html` – האפליקציה המוכנה (מה שמוגש באתר)
- `src/` – קוד המקור · `build.py` – בונה את `public/index.html` (מטמיע פונטים, לוגו ו-mp4-muxer)
- `SPEC_v2.md` – האפיון המלא · `REVIEW.md` – ביקורת האפיון

Live: https://www.beshvili.com/hani/ (served from beshvili/public/hani, deployed with the Bishvili site on every push to main). `build.py` updates both copies.

במצב אתר ציבורי ה-AI (Claude) לא פעיל – האפליקציה עובדת במצב בסיסי (ניתוח במכשיר + מאגר טקסטים).
שלב הבא אפשרי: Supabase Edge Function שמתחברת ל-Anthropic API לסיווג קטעים וכתיבת טקסטים, עם הגבלת שימוש בצד השרת.
