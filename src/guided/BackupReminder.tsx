import { useEffect, useState } from 'react';
import { useT } from '../i18n';
import { useApp } from '../ui/controls';
import { backupMilestones, hasDraftContent } from '../model/navigation';
import { backupJSON } from '../model/store';
import { saveFile } from '../platform';
export function BackupReminder() {
  const { p, update } = useApp();
  const t = useT();
  const [visible, Visible] = useState('');
  useEffect(() => {
    if (visible) return;
    const eligible = backupMilestones(p).filter((id) => !p.backupMilestones?.includes(id));
    if (!eligible.length) return;
    Visible(eligible[eligible.length - 1]);
    update((d) => {
      d.backupMilestones = [...new Set([...(d.backupMilestones ?? []), ...eligible])];
    });
  }, [p, visible, update]);
  // Reset clears both progress and the current reminder; restoring a draft preserves its shown milestones.
  useEffect(() => {
    if (!hasDraftContent(p)) Visible('');
  }, [
    p.personal.name,
    p.goal.role,
    p.experience.length,
    p.education.length,
    p.skills.length,
    p.summary,
  ]);
  if (!visible) return null;
  return (
    <aside className="backup-reminder" aria-label={t('תזכורת גיבוי', 'Backup reminder')}>
      <div>
        <b>{t('כדאי לשמור גם עותק אצלך', 'Keep a backup copy too')}</b>
        <p>
          {t(
            'הטיוטה שמורה בדפדפן. גיבוי מאפשר להמשיך גם במכשיר אחר.',
            'Your draft is saved in this browser. A backup lets you continue on another device.',
          )}
        </p>
      </div>
      <div className="row">
        <button
          className="btn small"
          onClick={() => {
            saveFile('cv-studio-backup.json', backupJSON(p), 'application/json');
            Visible('');
          }}
        >
          {t('הורדת גיבוי', 'Download backup')}
        </button>
        <button className="text-button" onClick={() => Visible('')}>
          {t('לא עכשיו', 'Not now')}
        </button>
      </div>
    </aside>
  );
}
