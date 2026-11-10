import { useEffect, useRef, useState } from 'react';
import { useT } from '../i18n';
import { useApp } from '../ui/controls';
import { parseBackup } from '../model/store';
import {
  planBackupLoad,
  replaceDraft,
  RECOVERY_KEY,
  type BackupLoadPlan,
} from '../model/draft-swap';
export type BackupProblem =
  | 'document'
  | 'import'
  | 'json'
  | 'version'
  | 'content'
  | 'read'
  | 'large'
  | 'recovery';
export function backupProblem(name: string, text: string): BackupProblem | null {
  if (/\.(pdf|docx?|rtf|odt|png|jpe?g)$/i.test(name)) return 'document';
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    return 'json';
  }
  if (raw && typeof raw === 'object' && (raw as { format?: unknown }).format === 'cv-studio-import')
    return 'import';
  try {
    parseBackup(text);
    return null;
  } catch (error) {
    return error instanceof Error && error.message === 'unsupported-version'
      ? 'version'
      : 'content';
  }
}
export function BackupLoader() {
  const { p, update, toast } = useApp();
  const t = useT();
  const input = useRef<HTMLInputElement>(null);
  const alert = useRef<HTMLElement>(null);
  const [problem, Problem] = useState<BackupProblem | null>(null);
  const [importText, ImportText] = useState('');
  const [busy, Busy] = useState(false);
  const [pending, Pending] = useState<BackupLoadPlan | null>(null);
  useEffect(() => {
    if (problem) alert.current?.focus({ preventScroll: true });
  }, [problem]);
  const copy: Record<BackupProblem, [string, string]> = {
    document: [
      t('זהו מסמך קורות חיים, לא גיבוי של האתר', 'This is a CV document, not a site backup'),
      t(
        'קובצי PDF ו-⁠Word פותחים דרך „כבר יש לי קורות חיים”. שם תמצאו הנחיה לצ׳אט שיכין קובץ מתאים לייבוא.',
        'Use “I already have a PDF or Word CV”. It includes a chat prompt to prepare a compatible import file.',
      ),
    ],
    import: [
      t(
        'הקובץ מתאים לייבוא קורות חיים, ולא לטעינת גיבוי',
        'This file is for importing a CV, not restoring a backup',
      ),
      t(
        'זה הקובץ שהצ׳אט הכין. לחצו על הכפתור הבא כדי לפתוח אותו במסלול הייבוא ולבדוק את הפרטים לפני אישור.',
        'This is the file from your chat. Use the button below to open it in the import flow and review it before approval.',
      ),
    ],
    json: [
      t('לא הצלחנו לקרוא את הקובץ', 'We could not read this file'),
      t(
        'בחרו בקובץ JSON שהורדתם דרך „הורדת גיבוי” באתר. אם קיבלתם קוד מצ׳אט, הדביקו אותו במסלול ייבוא קורות חיים. שינוי סיומת הקובץ ל-json אינו ממיר אותו.',
        'Choose the JSON file downloaded with Download backup. If your chat returned code, paste it in the CV import flow. Renaming a file to .json does not convert it.',
      ),
    ],
    version: [
      t(
        'הגיבוי נוצר בגרסה שעדיין אינה נתמכת כאן',
        'This backup uses a version that is not supported here',
      ),
      t(
        'נסו לרענן את האתר ולטעון את הגיבוי שוב. שמרו את הקובץ המקורי. אם זה לא עוזר, שלחו משוב עם מספר הגרסה בלבד, בלי לצרף פרטים אישיים.',
        'Refresh the site and try again. Keep the original backup. If it still fails, send feedback with its version number only, without personal details.',
      ),
    ],
    content: [
      t('זה אינו גיבוי תקין של CV Studio', 'This is not a valid CV Studio backup'),
      t(
        'הקובץ נקרא, אבל חסרים בו פרטי הגיבוי שהאתר צריך. נסו עותק אחר שהורדתם מהאתר. לקובץ שהצ׳אט הכין, השתמשו בייבוא קורות חיים.',
        'The file was read, but the backup information required by this site is missing or invalid. Try another backup downloaded from the site. Use CV import for a file prepared by your chat.',
      ),
    ],
    read: [
      t('לא הצלחנו לפתוח את הקובץ במכשיר', 'We could not open the file on this device'),
      t(
        'נסו לבחור את הקובץ שוב. אם הוא נמצא בענן, הורידו אותו קודם למכשיר ואז בחרו בו.',
        'Select the file again. If it is stored in the cloud, download it to this device first.',
      ),
    ],
    recovery: [
      t('הגיבוי לא נטען', 'The backup was not loaded'),
      t(
        'לא הצלחנו לשמור עותק לשחזור של הטיוטה הנוכחית, ולכן לא החלפנו אותה. אפשר להוריד גיבוי של הטיוטה הנוכחית דרך „הטיוטה שלי” ולנסות שוב.',
        'We could not save a recovery copy of your current draft, so it was not replaced. Download a backup of it from My draft and try again.',
      ),
    ],
    large: [
      t('קובץ הגיבוי גדול מדי לטעינה', 'The backup file is too large'),
      t(
        'אפשר לטעון קובץ גיבוי עד 10MB. בדקו שבחרתם קובץ JSON של האתר ולא את המסמך המקורי.',
        'Choose a site JSON backup of up to 10MB, rather than the original CV document.',
      ),
    ],
  };
  // Loading a backup never discards a draft silently: a recovery copy is saved first, and the toast offers Undo.
  const apply = (plan: BackupLoadPlan) => {
    if (plan.recovery) {
      try {
        localStorage.setItem(RECOVERY_KEY, plan.recovery);
        window.dispatchEvent(new Event('cv-studio:recovery-changed'));
      } catch {
        Pending(null);
        Problem('recovery');
        return;
      }
    }
    const original = structuredClone(p);
    Pending(null);
    update((d) => replaceDraft(d, plan.next));
    toast(
      plan.recovery
        ? t(
            'הגיבוי נטען. הטיוטה הקודמת נשמרה לשחזור.',
            'Backup loaded. Your previous draft was saved for recovery.',
          )
        : t('הגיבוי נטען', 'Backup loaded'),
      plan.recovery ? () => update((d) => replaceDraft(d, original)) : undefined,
    );
  };
  const openImport = () => {
    Problem(null);
    window.dispatchEvent(
      new CustomEvent('cv-studio:open-import', { detail: { text: importText || undefined } }),
    );
  };
  return (
    <div className="welcome-backup backup-loader">
      <div className="backup-loader-actions">
        <span>{t('יש לכם קובץ גיבוי ממכשיר אחר?', 'Have a backup file from another device?')}</span>
        <button
          type="button"
          className="btn small"
          disabled={busy}
          onClick={() => input.current?.click()}
        >
          {busy ? t('קוראים את הגיבוי…', 'Reading backup…') : t('טעינת גיבוי', 'Load backup')}
        </button>
      </div>
      <input
        hidden
        ref={input}
        type="file"
        accept=".json,application/json"
        onChange={async (e) => {
          const el = e.currentTarget;
          const file = el.files?.[0];
          if (!file) return;
          Problem(null);
          Pending(null);
          ImportText('');
          Busy(true);
          try {
            if (file.size > 10_000_000) {
              Problem('large');
              return;
            }
            if (/\.(pdf|docx?|rtf|odt|png|jpe?g)$/i.test(file.name)) {
              Problem('document');
              return;
            }
            const text = await file.text();
            const issue = backupProblem(file.name, text);
            if (issue) {
              if (issue === 'import') ImportText(text);
              Problem(issue);
              return;
            }
            const plan = planBackupLoad(p, text);
            if (plan.needsConfirm) Pending(plan);
            else apply(plan);
          } catch {
            Problem('read');
          } finally {
            Busy(false);
            el.value = '';
          }
        }}
      />
      {pending && (
        <section
          className="restart-confirm backup-confirm"
          role="alertdialog"
          aria-labelledby="backup-confirm-title"
        >
          <h3 id="backup-confirm-title">
            {t(
              'לטעון את הגיבוי במקום הטיוטה הנוכחית?',
              'Load the backup instead of your current draft?',
            )}
          </h3>
          <p>
            {pending.next.personal.name.trim()
              ? t(
                  `בגיבוי: קורות החיים של ${pending.next.personal.name.trim()}.`,
                  `In the backup: ${pending.next.personal.name.trim()}'s CV.`,
                )
              : t('בגיבוי אין שם.', 'The backup has no name.')}{' '}
            {t(
              'הטיוטה הנוכחית תישמר לשחזור דרך „הטיוטה שלי”. אם כבר קיימת טיוטת שחזור, היא תוחלף.',
              'Your current draft will be saved for recovery in My draft, replacing any previous recovery copy.',
            )}
          </p>
          <div className="row">
            <button type="button" className="btn primary" onClick={() => apply(pending)}>
              {t('כן, לטעון את הגיבוי', 'Yes, load the backup')}
            </button>
            <button type="button" className="btn" onClick={() => Pending(null)}>
              {t('ביטול, להשאיר את הטיוטה', 'Cancel, keep my draft')}
            </button>
          </div>
        </section>
      )}
      {problem && (
        <section ref={alert} tabIndex={-1} className="file-error" role="alert">
          <h3>{copy[problem][0]}</h3>
          <p>{copy[problem][1]}</p>
          <p className="file-error-safe">
            {t('הטיוטה הנוכחית לא השתנתה.', 'Your current draft is unchanged.')}
          </p>
          <div className="row">
            <button type="button" className="btn" onClick={() => input.current?.click()}>
              {t('בחירת קובץ אחר', 'Choose another file')}
            </button>
            {['document', 'import', 'json', 'content'].includes(problem) && (
              <button type="button" className="btn" onClick={openImport}>
                {problem === 'import'
                  ? t('פתיחת הקובץ בייבוא קורות חיים', 'Open this file in CV import')
                  : t('מעבר לייבוא קורות חיים', 'Go to CV import')}
              </button>
            )}
          </div>
        </section>
      )}
    </div>
  );
}
