<div dir="rtl">

# איך לקרוא ולשנות את הקוד של CV Studio

המדריך מציג את הקוד כפי שהוא בנוי היום. שמות הקבצים והמשתנים באנגלית, וההסברים כאן בעברית.

## סדר קריאה מומלץ

1. **`src/model/types.ts`**: מבנה המידע. `Profile` הוא כל טיוטת קורות החיים, ו־`ExperienceItem` הוא תפקיד אחד.
2. **`src/App.tsx`**: טעינת הטיוטה, שינוי המידע ושמירה אוטומטית. `ResumeEditor` מחבר את המידע לממשק.
3. **`src/guided/Studio.tsx`**: בחירת השאלה שמוצגת כעת, המעבר בין השלבים וחיבור התצוגה המקדימה.
4. **`src/ui/Preview.tsx`**: המסגרת של התצוגה המקדימה ופעולות העריכה שלה.
5. **`src/render/CvDocument.tsx`**: המסמך עצמו, כולל כותרות, ניסיון, לימודים וכישורים.

אין צורך לקרוא את כל הפרויקט לפני שינוי קטן. התחילי בטבלה הבאה, מצאי רכיב אחד ועקבי אחר ה־imports שלו.

## מה לשנות ואיפה

| השינוי הרצוי                          | הקבצים הרלוונטיים                                                                                                                                  |
| ------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------- |
| צבעים, כפתורים, מרווחים והתאמה לטלפון | [`src/styles.css`](../src/styles.css)                                                                                                              |
| ברירת המחדל של טקסט הפתיחה            | [`src/site-content.ts`](../src/site-content.ts)                                                                                                    |
| השאלות ומעברים במסלול הפעיל           | [`src/guided/Studio.tsx`](../src/guided/Studio.tsx)                                                                                                |
| תיאור עבודה ושאלות שעוזרות לזכור      | [`RoleStory.tsx`](../src/guided/RoleStory.tsx), [`memory.ts`](../src/guided/memory.ts)                                                             |
| הצעות כישורים וניהול הקטגוריות        | [`SkillsPanel.tsx`](../src/guided/SkillsPanel.tsx), [`skills.ts`](../src/guided/skills.ts), [`SkillSections.tsx`](../src/guided/SkillSections.tsx) |
| עזרה לצד שדות                         | [`src/help.ts`](../src/help.ts), [`src/ui/Help.tsx`](../src/ui/Help.tsx)                                                                           |
| תרגומי ממשק וכותרות המסמך             | [`src/i18n.ts`](../src/i18n.ts)                                                                                                                    |
| ייבוא קורות חיים קיימים               | [`src/import/`](../src/import/)                                                                                                                    |
| קריאת טקסט היסטוריית עבודה            | [`HistoryHelper.tsx`](../src/guided/HistoryHelper.tsx), [`history.ts`](../src/guided/history.ts)                                                   |
| שאלות מקצועיות לכל תפקיד              | [`bank.ts`](../src/questions/bank.ts), [`engine.ts`](../src/questions/engine.ts) |
| הפיכת תשובות לשורות ושמירה על עובדות   | [`rules.ts`](../src/phrasing/rules.ts), [`phrase.ts`](../src/phrasing/phrase.ts), [`facts.ts`](../src/phrasing/facts.ts), [`coach.ts`](../src/phrasing/coach.ts) |
| בדיקה והמלצות לשיפור                  | [`src/diagnosis/rules.ts`](../src/diagnosis/rules.ts)                                                                                              |
| תבניות, גופנים ועיצוב המסמך           | [`cvStyles.ts`](../src/render/cvStyles.ts), [`CvDocument.tsx`](../src/render/CvDocument.tsx)                                                       |
| פלט Word                              | [`src/render/docx.ts`](../src/render/docx.ts)                                                                                                      |
| מסך בחירת העיצוב וההורדה              | [`src/screens/Design.tsx`](../src/screens/Design.tsx)                                                                                              |
| האדמין                                | [`AdminDashboard.tsx`](../app/admin/AdminDashboard.tsx), [`app/api/admin/route.ts`](../app/api/admin/route.ts)                                     |
| מדידת ביקורים                         | [`src/usage.ts`](../src/usage.ts), [`lib/usage-metrics.ts`](../lib/usage-metrics.ts), [`app/api/events/route.ts`](../app/api/events/route.ts)      |

טקסט הפתיחה יכול להגיע גם מהאדמין במסד הנתונים. שינוי ברירת המחדל בקוד אינו דורס בהכרח טקסט שכבר נשמר באדמין.

## איך המידע זורם

```text
User answer
  -> update(draft => ...)
  -> Profile in src/App.tsx
  -> guided question + live CV document
  -> automatic browser save
```

`useApp()` חושף למסכים את הטיוטה ואת פעולות העריכה. בחלק מהקבצים הטיוטה נקראת עדיין `p`, שם קצר שנשמר לצורך תאימות. בקובץ הכניסה היא נקראת `profile`.

פעולת `update` עורכת עותק של הטיוטה ומעדכנת את זמן השינוי. לכן רכיב יכול לקרוא את הטיוטה, אבל שינוי צריך לעבור דרך `update`, כדי שהשמירה והתצוגה יתעדכנו יחד. זהו דפוס שכבר קיים בקוד:

```tsx
const { p: profile, update } = useApp();

function changeSummary(text: string) {
  update((draft) => {
    draft.summary = text;
  });
}
```

זהו הסבר לדפוס הקיים, לא קובץ חדש שצריך להוסיף.

## מה רץ בדפדפן ומה רץ בשרת

- **`src/`** מכיל את הממשק, טיוטת קורות החיים, כללי הניסוח והייצוא. הטיוטה נשמרת במכשיר.
  - **`src/questions/`** בנק השאלות המקצועיות (`bank.ts`, נתונים בלבד) והמנוע שמחליט אילו שאלות לשאול (`engine.ts`).
  - **`src/phrasing/`** הופך את תשובות המשתמש לשורות בקורות החיים (`rules.ts`, `phrase.ts`), בודק שמספרים ועובדות לא השתנו (`facts.ts`) ומציע משימות לשיפור ניסוח (`coach.ts`). לא מוסיף עובדות שלא נמסרו.
- **`app/`** מכיל דפי אתר ונתיבי שרת. `app/Builder.tsx` מחבר את האפליקציה לדף הראשי.
- **`app/api/`** מטפל במשובים, מדידת שימוש ופעולות האדמין.
- **`lib/`** מכיל עזרי שרת, אימות וכללי מדידה.
- **`db/` ו־`drizzle/`** מכילים הגדרות ומיגרציות של מסד הנתונים. שינויים כאן עשויים לדרוש עדכון מסד בנפרד מפרסום הקוד.
- **`scripts/`** מכיל בדיקות וכלי בנייה ופרסום. חלק מקובצי התשתית הגיעו מתבנית האחסון ואינם קוד של מסכי המוצר.

## שלוש הבחנות שחוסכות טעויות

**הממשק והמסמך מעוצבים בנפרד.** `src/styles.css` מעצב את האתר. `cvStyles.ts` ו־`CvDocument.tsx` מעצבים את קורות החיים. שינוי במסמך צריך להיבדק גם ב־`docx.ts`, כי Word משתמש במסלול ייצוא נפרד.

**סדר השלבים אינו המספר השמור שלהם.** `src/model/navigation.ts` קובע את סדר ההתקדמות. מזהי השלבים נשמרים בטיוטות ובכתובות. כדי לשנות סדר, עדכני את הזרימה ולא את משמעות המזהים שכבר נשמרו.

**תיקיית `screens` אינה נקודת הכניסה לכל המסכים.** המסלול הפעיל מנוהל ב־`guided/Studio.tsx`. בתיקיית `screens` נשאר רק מסך העיצוב וההורדה `Design.tsx`; המסכים של המסלול הקודם נמחקו.

## כללי עבודה פשוטים

- העדיפי שמות כמו `profile`, `setProfile` ו־`pendingSummary` על שמות של אות אחת בקוד חדש.
- פונקציה צריכה לטפל בנושא ברור. כששאלה או רכיב גדלים, הפרידי רכיב בתיקייה הקיימת וייבאי אותו למקום השימוש.
- כתבי הערה כשצריך להסביר החלטה, מגבלת תאימות או שמירה על מידע. אין צורך לתאר במילים כל שורה.
- אל תשני שמות של שדות שנשמרים ב־JSON בלי לבדוק מיגרציה ב־`schema.ts` ו־`defaults.ts`.
- שמרי נוסחאות, מספרים והסתייגויות של המשתמש. הצעת ניסוח אינה מקור לעובדות חדשות.
- אל תשני סדר של כללי CSS רק לצורך סידור הקובץ. סדר הכללים יכול להשפיע על המראה.

## תהליך שינוי קטן

1. פתחי ענף ב־Git או שמרי נקודת חזרה לפני העבודה.
2. הפעילי `npm run dev` ושני רכיב אחד.
3. הפעילי `npm run format` כדי לשמור על קריאות אחידה.
4. הפעילי `npm run verify` ולאחר מכן `npm run build`.
5. בדקי את המסך ואת הייצוא הרלוונטי בדפדפן.
6. קראי את ה־diff, שמרי commit והעלי ל־GitHub.
7. פרסמי ל־Cloudflare בנפרד, כשאת רוצה שהשינוי יופיע באתר החי.

בדיקות QA בדפדפן אמיתי (בנייה, שמירה, ייבוא, אייפון, PDF ו-Word) רצות מהעוזר המלכותי. הפירוט ב־[qa/README.he.md](../qa/README.he.md).

הוראות ההרצה נמצאות ב־[README בעברית](../README.he.md), והוראות הפרסום ב־[README הראשי](../README.md#deployment).

</div>
