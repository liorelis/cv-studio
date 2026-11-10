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
  parseExistingCv,
  describeImportField,
  type CvImport,
} from './existing-cv';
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
  const parse = (text: string) => {
    try {
      const result = parseExistingCv(text, p.uiLang);
      Candidate(result);
      Checked(false);
      ErrorText('');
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
              'מעלים אותו כאן ובודקים לפני שמוסיפים לטיוטה.',
              'Import it below and review it before opening your draft.',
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
        <div className="import-file-actions">
          <button
            type="button"
            className="btn primary"
            disabled={busy}
            onClick={() => input.current?.click()}
          >
            {busy
              ? t('קוראים את הקובץ…', 'Reading file…')
              : t('בחירת הקובץ שהצ׳אט הכין', 'Choose the file from your chat')}
          </button>
          <small>
            {t(
              'כאן מעלים JSON בלבד. את ה-⁠PDF או ה-⁠Word מצרפים לצ׳אט. הקובץ המיובא נקרא במכשיר ואינו נשלח לשרת האתר.',
              'Import JSON here. Attach PDF or Word in your chat. The import is read locally and is not sent to this site’s server.',
            )}
          </small>
          <input
            hidden
            ref={input}
            type="file"
            accept=".json,application/json"
            onChange={async (e) => {
              const el = e.currentTarget;
              const file = el.files?.[0];
              if (!file) return;
              Busy(true);
              ErrorText('');
              Candidate(null);
              Checked(false);
              try {
                if (file.size > IMPORT_LIMIT) throw new ImportError('large');
                if (!/\.json$/i.test(file.name)) throw new ImportError('format');
                parse(await file.text());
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
          <summary>
            {t(
              'הצ׳אט החזיר קוד במקום קובץ? מדביקים כאן',
              'Got JSON instead of a file? Paste it here',
            )}
          </summary>
          <label className="fld">
            <span>{t('קוד ה-⁠JSON מהצ׳אט', 'JSON from your chat')}</span>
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
              dir="ltr"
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
            <h3>{t('זה מה שנקרא מהקובץ', 'Here is what the file contains')}</h3>
            <p>
              {t(
                `פריטי ניסיון: ${candidate.profile.experience.length} · לימודים: ${candidate.profile.education.length} · כישורים: ${candidate.profile.skills.length}`,
                `${candidate.profile.experience.length} experience entries · ${candidate.profile.education.length} education entries · ${candidate.profile.skills.length} skills`,
              )}
            </p>
            <p>
              {t(
                'בדקו מול המסמך המקורי, במיוחד מספרים, תאריכים ושמות תפקידים. האתר בודק את מבנה הקובץ, ולא יכול לאמת שהצ׳אט העתיק נכון.',
                'Compare with your source, especially numbers, dates and job titles. The site validates the file structure; it cannot verify that the chat copied your source correctly.',
              )}
            </p>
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
                      Checked(false);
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
                    Checked(false);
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
