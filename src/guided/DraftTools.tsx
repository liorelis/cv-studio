import { openMyJobs } from './MyJobs';
import { useEffect, useRef, useState } from 'react';
import { useT } from '../i18n';
import { useApp } from '../ui/controls';
import { newProfile } from '../model/defaults';
import type { Profile } from '../model/types';
import { backupJSON, parseBackup } from '../model/store';
import { saveFile } from '../platform';

const RECOVERY = 'cv-studio:previous-draft';
function recovery(): Profile | null {
  try {
    const text = localStorage.getItem(RECOVERY);
    return text ? parseBackup(text) : null;
  } catch {
    return null;
  }
}
export function DraftTools() {
  const { p, update, toast } = useApp();
  const t = useT();
  const [confirm, Confirm] = useState(false);
  const [previous, Previous] = useState<Profile | null>(recovery);
  const box = useRef<HTMLDetailsElement>(null);
  useEffect(() => {
    const open = () => {
      if (box.current) {
        box.current.open = true;
        box.current.scrollIntoView({ block: 'nearest' });
      }
      Confirm(true);
    };
    window.addEventListener('cv-studio:restart', open);
    return () => window.removeEventListener('cv-studio:restart', open);
  }, []);
  useEffect(() => {
    const outside = (e: PointerEvent) => {
      const el = box.current;
      if (el?.open && !el.contains(e.target as Node)) {
        el.open = false;
        Confirm(false);
      }
    };
    document.addEventListener('pointerdown', outside);
    return () => document.removeEventListener('pointerdown', outside);
  }, []);
  useEffect(() => {
    const refresh = () => Previous(recovery());
    window.addEventListener('cv-studio:recovery-changed', refresh);
    return () => window.removeEventListener('cv-studio:recovery-changed', refresh);
  }, []);
  const replace = (profile: Profile) =>
    update((d) => {
      for (const key of Object.keys(d)) delete (d as unknown as Record<string, unknown>)[key];
      Object.assign(d, profile);
    });
  const backup = () => saveFile('cv-studio-backup.json', backupJSON(p), 'application/json');
  const start = () => {
    const old = structuredClone(p);
    Previous(old);
    try {
      localStorage.setItem(RECOVERY, backupJSON(old));
    } catch {
      toast(
        t(
          'הטיוטה הקודמת זמינה לשחזור עד סגירת העמוד. מומלץ להוריד גיבוי.',
          'The previous draft can be restored until this page closes. Download a backup if needed.',
        ),
      );
    }
    const fresh = newProfile();
    fresh.uiLang = p.uiLang;
    fresh.guide = { stage: 0, question: 'role', item: '', edu: '', persona: '' };
    replace(fresh);
    Confirm(false);
    if (box.current) box.current.open = false;
  };
  return (
    <details ref={box} className="draft-tools">
      <summary>{t('הטיוטה שלי', 'My draft')}</summary>
      <div className="draft-tools-body">
        {confirm ? (
          <section
            className="restart-confirm"
            aria-label={t('אישור התחלה מחדש', 'Confirm starting over')}
          >
            <h2>{t('להתחיל קורות חיים חדשים?', 'Start a new CV?')}</h2>
            <p>
              {t(
                'כל השדות יתאפסו. הטיוטה הנוכחית תישמר לשחזור במכשיר הזה, עד האיפוס הבא. אפשר גם להוריד גיבוי.',
                'All fields will be reset. This draft will remain recoverable on this device until the next reset. You can also download a backup.',
              )}
            </p>
            {previous && (
              <p className="recovery-replacement-note">
                {t(
                  'כבר קיימת טיוטה קודמת לשחזור. התחלה מחדש תחליף אותה בטיוטה הנוכחית.',
                  'A previous recovery draft already exists. Starting over will replace it with your current draft.',
                )}
              </p>
            )}
            <div className="row">
              <button className="btn primary" onClick={() => Confirm(false)}>
                {t('להישאר בטיוטה', 'Keep my draft')}
              </button>
              <button className="btn" onClick={backup}>
                {t('הורדת גיבוי לפני האיפוס', 'Download a backup first')}
              </button>
            </div>
            <button className="btn danger-outline" onClick={start}>
              {t('כן, להתחיל מחדש', 'Yes, start over')}
            </button>
          </section>
        ) : (
          <>
            <p>
              {t(
                'הטיוטה נשמרת אוטומטית בדפדפן הזה.',
                'Your draft saves automatically in this browser.',
              )}
            </p>
            <div className="draft-tool-buttons">
              <button
                className="btn"
                onClick={(e) => {
                  (
                    e.currentTarget.closest('details') as HTMLDetailsElement | null
                  )?.removeAttribute('open');
                  openMyJobs();
                }}
              >
                {t('המשרות שלי', 'My jobs')}
              </button>
              <button className="btn" onClick={backup}>
                {t('הורדת גיבוי', 'Download backup')}
              </button>
              <button className="btn" onClick={() => Confirm(true)}>
                {t('התחלה מחדש', 'Start over')}
              </button>
              {previous && (
                <button
                  className="btn"
                  onClick={() => {
                    const current = structuredClone(p);
                    replace(previous);
                    Previous(current);
                    try {
                      localStorage.setItem(RECOVERY, backupJSON(current));
                    } catch {}
                    toast(t('הטיוטה הקודמת שוחזרה', 'Previous draft restored'));
                  }}
                >
                  {t('שחזור הטיוטה הקודמת', 'Restore previous draft')}
                </button>
              )}
            </div>
          </>
        )}
      </div>
    </details>
  );
}
