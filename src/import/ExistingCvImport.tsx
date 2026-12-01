import { languageLabel } from '../model/languages';
import { useEffect, useRef, useState } from 'react';
import { useT } from '../i18n';
import { useApp } from '../ui/controls';
import { CvDocument } from '../render/CvDocument';
import { backupJSON } from '../model/store';
import { hasDraftContent } from '../model/navigation';
import type { LangLevel } from '../model/types';
import {
  IMPORT_LIMIT,
  ImportError,
  importPrompt,
  describeImportField,
  type CvImport,
} from './existing-cv';
import { fromFile, fromPaste, type ImportSource } from './read-file';
export function ExistingCvImport() {
  const { p, update, toast } = useApp();
  const t = useT();
  const input = useRef<HTMLInputElement>(null);
  const root = useRef<HTMLDetailsElement>(null);
  const errorBox = useRef<HTMLElement>(null);
  const promptBox = useRef<HTMLTextAreaElement>(null);
  const promptDetails = useRef<HTMLDetailsElement>(null);
  const [json, Json] = useState('');
  const [candidate, Candidate] = useState<CvImport | null>(null);
  const [source, Source] = useState<ImportSource>('auto');
  const [error, ErrorText] = useState('');
  const [checked, Checked] = useState(false);
  const [busy, Busy] = useState(false);
  const prompt = importPrompt(p.uiLang);
  const errorText = (error: unknown) => {
    const code = error instanceof ImportError ? error.code : '';
    const field = error instanceof ImportError ? error.field : '';
    const messages: Record<string, string> = {
      large: t(
        'הקובץ גדול מדי. גודל הייבוא המרבי הוא 500KB.',
        'The import file is too large. The limit is 500KB.',
      ),
      json: t(
        'לא הצלחנו לקרוא את ה-⁠JSON. העתיקו רק את הקוד שהצ׳אט החזיר או בחרו בקובץ שהכין.',
        'We could not read the JSON. Paste only the returned JSON or select the generated file.',
      ),
      format: t(
        'זה אינו קובץ הייבוא המתאים. השתמשו בפרומפט כאן. גיבוי של CV Studio טוענים דרך טעינת גיבוי.',
        'This is not the expected import format. Use the prompt below. Restore CV Studio backups with Load backup.',
      ),
      date: t(
        'תאריך לא בפורמט הנכון. צריך שנה (2024) או שנה וחודש (2024-01). בקשו מהצ׳אט לתקן, בלי לנחש מידע חסר.',
        'A date is not in the right format. Use a year (2024) or year and month (2024-01). Ask the chat to fix it without guessing missing information.',
      ),
      level: t(
        'רמת שפה אינה מזוהה. בקשו מהצ׳אט להשתמש בערכים שבפרומפט, או להשאיר רמה ריקה.',
        'A language level is invalid. Use a level from the prompt or leave it empty.',
      ),
      empty: t(
        'אין מספיק מידע ברשומה. בקשו מהצ׳אט להסיר רשומות ריקות ולשמור את הפרטים מהמסמך.',
        'An entry has no content. Ask the chat to remove empty placeholders and retain the source information.',
      ),
      long: t(
        'אחד הסעיפים ארוך מהמותר. בקשו מהצ׳אט לפצל אותו לפי הפרומפט, בלי להשמיט עובדות.',
        'A field exceeds the limit. Ask the chat to split it according to the prompt without dropping facts.',
      ),
      link: t(
        'אחד הקישורים אינו כתובת אתר תקינה. אפשר לתקן או להסיר אותו בקובץ.',
        'One link is not a valid website address. Correct it or remove it from the file.',
      ),
      scan: t(
        'לא מצאנו טקסט בקובץ. כנראה זו סריקה או תמונה של קורות חיים. נסו את קובץ ה-⁠Word המקורי, או היעזרו בצ׳אט (למטה).',
        'We found no text in this file. It is probably a scan or an image. Try the original Word file, or use a chat (below).',
      ),
      nothing: t(
        'קראנו את הקובץ אבל לא זיהינו בו חלקים של קורות חיים. נסו את קובץ ה-⁠Word המקורי, הדביקו את הטקסט, או היעזרו בצ׳אט (למטה).',
        'We read the file but could not find CV sections in it. Try the original Word file, paste the text, or use a chat (below).',
      ),
      read: t(
        'לא הצלחנו לקרוא את הקובץ הזה. נסו לשמור אותו מחדש כ-⁠PDF או כ-⁠Word, להדביק את הטקסט, או להיעזר בצ׳אט (למטה).',
        'We could not read this file. Try saving it again as PDF or Word, pasting the text, or using a chat (below).',
      ),
      locked: t(
        'ה-⁠PDF הזה נעול בסיסמה או בהגנה. העלו את קובץ ה-⁠Word, או שמרו PDF חדש בלי הגנה.',
        'This PDF is protected. Upload the Word file, or save a new PDF without protection.',
      ),
      doc: t(
        'זה קובץ Word ישן (‎.doc). פתחו אותו ב-⁠Word ושמרו בשם כ-⁠‎.docx או כ-⁠PDF, ואז העלו שוב.',
        'This is an old Word file (.doc). Open it in Word, save it as .docx or PDF, and upload again.',
      ),
      image: t(
        'זו תמונה, ואין בה טקסט שאפשר לקרוא. העלו את קורות החיים כ-⁠PDF או כ-⁠Word.',
        'This is an image with no readable text. Upload your CV as PDF or Word.',
      ),
      type: t(
        'אפשר להעלות כאן PDF, Word (‎.docx) או קובץ מהצ׳אט (‎.json).',
        'You can upload a PDF, a Word file (.docx) or a chat file (.json).',
      ),
      big: t(
        'הקובץ גדול מ-⁠10MB. שמרו גרסה בלי תמונות ונסו שוב.',
        'The file is larger than 10MB. Save a version without images and try again.',
      ),
      browser: t(
        'הדפדפן הזה לא יודע לקרוא PDF כאן. נסו בכרום, בספארי או באדג׳ מעודכנים, או העלו את קובץ ה-⁠Word.',
        'This browser cannot read the PDF here. Try an up-to-date Chrome, Safari or Edge, or upload the Word file.',
      ),
    };
    return (
      (messages[code] ||
        t(
          'מבנה הקובץ אינו מתאים. בקשו מהצ׳אט להשתמש בדיוק בפורמט שבפרומפט.',
          'The file structure does not match. Ask the chat to follow the prompt schema exactly.',
        )) +
      (() => {
        const place = describeImportField(field);
        return place ? ' ' + t(`איפה: ${place.he}.`, `Where: ${place.en}.`) : '';
      })()
    );
  };
  const show = ({ result, source }: { result: CvImport; source: ImportSource }) => {
    Candidate(result);
    Source(source);
    Checked(false);
    ErrorText('');
  };
  const parse = (text: string) => {
    try {
      show(fromPaste(text, p.uiLang));
    } catch (error) {
      Candidate(null);
      Checked(false);
      ErrorText(errorText(error));
    }
  };
  const approve = () => {
    if (!candidate || candidate.pendingLanguages.length || !checked) return;
    if (hasDraftContent(p)) {
      try {
        localStorage.setItem('cv-studio:previous-draft', backupJSON(p));
        window.dispatchEvent(new Event('cv-studio:recovery-changed'));
      } catch {
        ErrorText(
          t(
            'לא הצלחנו לשמור עותק לשחזור של הטיוטה הקיימת. הייבוא לא בוצע והטיוטה לא השתנתה.',
            'We could not save a recovery copy of the current draft. Nothing was imported or changed.',
          ),
        );
        return;
      }
    }
    const imported = structuredClone(candidate.profile);
    imported.uiLang = p.uiLang;
    update((d) => {
      for (const key of Object.keys(d)) delete (d as unknown as Record<string, unknown>)[key];
      Object.assign(d, imported);
    });
    toast(t('קורות החיים יובאו. נעבור יחד על הפרטים.', 'CV imported. Let’s review the details.'));
  };
  useEffect(() => {
    const open = (event: Event) => {
      if (root.current) {
        root.current.open = true;
        root.current.scrollIntoView({ block: 'start', behavior: 'smooth' });
      }
      const text = (event as CustomEvent<{ text?: string }>).detail?.text;
      if (text) parse(text);
    };
    window.addEventListener('cv-studio:open-import', open);
    return () => window.removeEventListener('cv-studio:open-import', open);
  }, [p.uiLang]);
  useEffect(() => {
    if (error) errorBox.current?.focus({ preventScroll: true });
  }, [error]);
  return (
    <details ref={root} className="existing-cv-import">
      <summary>
        {t('כבר יש לי קורות חיים ב-⁠PDF או ב-⁠Word', 'I already have a PDF or Word CV')}
      </summary>
      <div className="existing-cv-body">
        <h2>{t('ממשיכים מהמסמך שכבר יש לכם', 'Start with the CV you already have')}</h2>
        <p className="note">
          {t(
            'מעלים את קורות החיים כ-⁠PDF או כ-⁠Word. האתר מזהה את החלקים לפי הכותרות (ניסיון, השכלה, כישורים, שפות) ומראה לכם מה נקרא לפני שזה נכנס לטיוטה. הקובץ נקרא במכשיר שלכם ולא נשלח לשרת.',
            'Upload your CV as PDF or Word. The site finds the parts by their headings (experience, education, skills, languages) and shows you what it read before anything goes into your draft. The file is read on your device and is not sent to the server.',
          )}
        </p>
        <div className="import-file-actions">
          <button
            type="button"
            className="btn primary"
            disabled={busy}
            onClick={() => input.current?.click()}
          >
            {busy
              ? t('קוראים את הקובץ…', 'Reading file…')
              : t('העלאת קובץ PDF או Word', 'Upload a PDF or Word file')}
          </button>
          <input
            hidden
            ref={input}
            type="file"
            accept=".pdf,.docx,.json,.txt,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,application/json,text/plain"
            onChange={async (e) => {
              const el = e.currentTarget;
              const file = el.files?.[0];
              if (!file) return;
              Busy(true);
              ErrorText('');
              Candidate(null);
              Checked(false);
              try {
                show(await fromFile(file, p.uiLang));
              } catch (error) {
                ErrorText(errorText(error));
              } finally {
                Busy(false);
                el.value = '';
              }
            }}
          />
        </div>
        <details className="import-paste">
          <summary>{t('אפשר גם להדביק את הטקסט', 'Or paste the text')}</summary>
          <label className="fld">
            <span>
              {t(
                'הטקסט של קורות החיים, או הקוד שהצ׳אט החזיר',
                'The text of your CV, or the code your chat returned',
              )}
            </span>
            <textarea
              value={json}
              onChange={(e) => {
                Json(e.target.value);
                Candidate(null);
                Checked(false);
                ErrorText('');
              }}
              maxLength={IMPORT_LIMIT + 1}
              rows={6}
              dir="auto"
              spellCheck={false}
            />
          </label>
          <button
            type="button"
            className="btn"
            disabled={!json.trim() || busy}
            onClick={() => parse(json)}
          >
            {t('בדיקת הפרטים לפני ייבוא', 'Review before importing')}
          </button>
        </details>
        <details className="import-chat">
          <summary>
            {t('הקובץ לא נקרא טוב? אפשר להיעזר בצ׳אט', 'File not read well? Use a chat instead')}
          </summary>
          <ol className="import-steps">
            <li>
              {t(
                'מעתיקים את ההנחיה ומצרפים לצ׳אט את קורות החיים הקיימים.',
                'Copy the prompt and attach your existing CV in your chat.',
              )}
            </li>
            <li>
              {t(
                'הצ׳אט מכין קובץ cv-studio-import.json. שומרים אותו במכשיר.',
                'The chat prepares cv-studio-import.json. Save it on your device.',
              )}
            </li>
            <li>
              {t(
                'מעלים אותו בכפתור למעלה, או מדביקים את הקוד בתיבת ההדבקה.',
                'Upload it with the button above, or paste the code in the paste box.',
              )}
            </li>
          </ol>
          <p className="note">
            {t(
              'אין צורך במנוי או בחיבור AI לאתר. הקובץ שתצרפו לצ׳אט יעבור לשירות שבחרתם. אפשר להסיר ממנו שם, טלפון ומייל לפני הצירוף.',
              'No AI subscription or API connection is required by this site. Attaching your CV in a chat shares it with that provider. You can remove your name, phone and email first.',
            )}
          </p>
          <div className="row import-actions">
            <button
              type="button"
              className="btn"
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(prompt);
                  toast(t('ההנחיה הועתקה', 'Prompt copied'));
                } catch {
                  if (promptDetails.current) promptDetails.current.open = true;
                  promptBox.current?.focus();
                  promptBox.current?.select();
                  toast(t('אפשר להעתיק ידנית מהתיבה', 'Copy the prompt from the text box'));
                }
              }}
            >
              {t('העתקת ההנחיה לצ׳אט', 'Copy chat prompt')}
            </button>
            <a href="https://chatgpt.com/" target="_blank" rel="noopener noreferrer">
              ChatGPT ↗
            </a>
            <a href="https://claude.ai/" target="_blank" rel="noopener noreferrer">
              Claude ↗
            </a>
          </div>
          <details ref={promptDetails} className="import-prompt">
            <summary>
              {t('הצגת ההנחיה או עריכתה בצ׳אט', 'View the prompt or edit it in your chat')}
            </summary>
            <label className="fld">
              <span>{t('הנחיה להמרת קורות החיים', 'CV conversion prompt')}</span>
              <textarea ref={promptBox} readOnly value={prompt} rows={10} />
            </label>
          </details>
        </details>
        {error && (
          <section ref={errorBox} tabIndex={-1} className="file-error" role="alert">
            <h3>{t('לא הצלחנו לייבא את הקובץ', 'We could not import this file')}</h3>
            <p>{error}</p>
            <p className="file-error-safe">
              {t('הטיוטה הנוכחית לא השתנתה.', 'Your current draft is unchanged.')}
            </p>
          </section>
        )}
        {candidate && (
          <section
            className="import-review"
            aria-label={t('בדיקת קורות החיים לייבוא', 'Review imported CV')}
          >
            <h3>{t('זה מה שנקרא מהקובץ', 'Here is what we read')}</h3>
            <p>
              {t(
                `פריטי ניסיון: ${candidate.profile.experience.length} · לימודים: ${candidate.profile.education.length} · כישורים: ${candidate.profile.skills.length}`,
                `${candidate.profile.experience.length} experience entries · ${candidate.profile.education.length} education entries · ${candidate.profile.skills.length} skills`,
              )}
            </p>
            <p>
              {source === 'auto'
                ? t(
                    'האתר סידר את הטקסט לפי הכותרות שבמסמך, בלי לשנות מילים. בדקו מול המקור: תפקיד וחברה בכל פריט, תאריכים, ושלא חסרה שורה. אחרי הייבוא אפשר לתקן הכל.',
                    'The site sorted your text by the headings in the document, without changing words. Compare with your source: the role and company of each item, dates, and that no line is missing. You can fix anything after importing.',
                  )
                : t(
                    'בדקו מול המסמך המקורי, במיוחד מספרים, תאריכים ושמות תפקידים. האתר בודק את מבנה הקובץ, ולא יכול לאמת שהצ׳אט העתיק נכון.',
                    'Compare with your source, especially numbers, dates and job titles. The site validates the file structure; it cannot verify that the chat copied your source correctly.',
                  )}
            </p>
            {source === 'auto' &&
              !candidate.profile.experience.length &&
              !candidate.profile.education.length && (
                <p className="note">
                  {t(
                    'לא מצאנו כותרות של ניסיון או השכלה. אם חסרים חלקים, נסו את קובץ ה-⁠Word המקורי או היעזרו בצ׳אט (למעלה).',
                    'We found no experience or education headings. If parts are missing, try the original Word file or use a chat (above).',
                  )}
                </p>
              )}
            {candidate.pendingLanguages.map((language) => (
              <div className="import-language" key={language.id}>
                <label className="fld">
                  <span>
                    {t(
                      `${languageLabel(language.name, p.uiLang)}: איזו רמה לציין? הרמה חסרה או לא אחידה במקור.`,
                      `What is your level in ${language.name}? The source level is missing or inconsistent.`,
                    )}
                  </span>
                  <select
                    value=""
                    onChange={(e) => {
                      const level = e.target.value as LangLevel;
                      if (!level) return;
                      Candidate((prev) =>
                        prev
                          ? {
                              profile: {
                                ...prev.profile,
                                languages: [
                                  ...prev.profile.languages,
                                  { id: language.id, name: language.name, level },
                                ],
                              },
                              pendingLanguages: prev.pendingLanguages.filter(
                                (x) => x.id !== language.id,
                              ),
                            }
                          : null,
                      );
                    }}
                  >
                    <option value="">{t('בחירת רמה', 'Choose a level')}</option>
                    <option value="native">{t('שפת אם', 'Native')}</option>
                    <option value="fluent">{t('שוטפת', 'Fluent')}</option>
                    <option value="good">{t('טובה', 'Good')}</option>
                    <option value="basic">{t('בסיסית', 'Basic')}</option>
                  </select>
                </label>
                <button
                  type="button"
                  className="text-button"
                  onClick={() => {
                    Candidate((prev) =>
                      prev
                        ? {
                            ...prev,
                            pendingLanguages: prev.pendingLanguages.filter(
                              (x) => x.id !== language.id,
                            ),
                          }
                        : null,
                    );
                  }}
                >
                  {t('לא להוסיף את השפה הזאת', 'Leave this language out')}
                </button>
              </div>
            ))}
            <div className="import-document">
              <CvDocument profile={candidate.profile} />
            </div>
            {hasDraftContent(p) && (
              <p className="note">
                {t(
                  'אישור הייבוא יחליף את הטיוטה הנוכחית. נשמור אותה לשחזור דרך „הטיוטה שלי”. אם כבר קיימת טיוטת שחזור, היא תוחלף.',
                  'Approving replaces your current draft. It will be saved for recovery in My draft, replacing any previous recovery copy.',
                )}
              </p>
            )}
            <label className="check">
              <input
                type="checkbox"
                checked={checked}
                onChange={(e) => Checked(e.target.checked)}
              />
              {t(
                'בדקתי מול המקור ואני רוצה לפתוח את הנתונים האלה כטיוטה',
                'I checked the source and want to open these details as my draft',
              )}
            </label>
            {candidate.pendingLanguages.length > 0 && (
              <p className="note">
                {t(
                  'כדי להמשיך, בחרו למעלה רמה לכל שפה, או "לא להוסיף את השפה הזאת".',
                  'To continue, choose a level for each language above, or "Leave this language out".',
                )}
              </p>
            )}
            <div className="row">
              <button
                type="button"
                className="btn primary"
                disabled={!checked || candidate.pendingLanguages.length > 0}
                onClick={approve}
              >
                {t('אישור ופתיחת הטיוטה המיובאת', 'Approve and open imported draft')}
              </button>
              <button
                type="button"
                className="btn ghost"
                onClick={() => {
                  Candidate(null);
                  Checked(false);
                  ErrorText('');
                }}
              >
                {t('ביטול הייבוא', 'Cancel import')}
              </button>
            </div>
          </section>
        )}
      </div>
    </details>
  );
}
