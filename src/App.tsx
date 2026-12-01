// Application entry: restore the local draft, then mount the editor and its shared context.
// Server-side feedback and admin data are handled separately in app/api/.

import { plainContent } from './model/text';
import { uniqueLanguages } from './model/languages';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { UiLang } from './i18n';
import { newProfile } from './model/defaults';
import {
  loadProfile,
  saveDraft,
  saveProfile,
  requestPersistentStorage,
  backupJSON,
} from './model/store';
import type { Profile } from './model/types';
import { CvDocument } from './render/CvDocument';
import { CV_CSS } from './render/cvStyles';
import { App as AppCtx, type AppApi } from './ui/controls';
import { trackUsage } from './usage';
import { INITIAL_GUIDE, Studio } from './guided/Studio';
import { startEditorSession, ownsEditor, onEditorConflict } from './model/editor-session';
import { guideFromHash, legacyStep } from './model/navigation';
import { NavigationSync } from './guided/NavigationSync';
import { printPage, safeFileName, saveFile } from './platform';

export default function App() {
  const [initial, setInitial] = useState<{ profile: Profile; savedAt: number } | null>(null);
  const [loadFailed, setLoadFailed] = useState(false);
  useEffect(() => {
    startEditorSession();
    loadProfile()
      .then((loaded) => {
        const profile = loaded ?? newProfile();
        const guide = guideFromHash(location.hash, profile, history.state?.cvGuide);
        if (guide) {
          profile.guide = guide;
          profile.step = legacyStep(guide.stage);
        }
        setInitial({ profile, savedAt: loaded?.updatedAt ?? 0 });
      })
      .catch(() => setLoadFailed(true));
  }, []);
  if (loadFailed)
    return (
      <main dir="rtl" className="draft-load-error">
        <h1>לא הצלחנו לטעון את הטיוטה</h1>
        <p>הטיוטה לא אופסה ולא הוחלפה. אפשר לנסות לטעון שוב.</p>
        <button className="btn" onClick={() => location.reload()}>
          ניסיון נוסף
        </button>
      </main>
    );
  return initial ? (
    <ResumeEditor initial={initial.profile} initialSavedAt={initial.savedAt} />
  ) : null;
}
function ResumeEditor({ initial, initialSavedAt }: { initial: Profile; initialSavedAt: number }) {
  const [profile, setProfile] = useState(initial);
  const [pages, setPages] = useState(1);
  const [saveStatus, setSaveStatus] = useState('saved');
  const [savedAt, setSavedAt] = useState(initialSavedAt);
  const isFirstRender = useRef(true);
  const [editorConflict, setEditorConflict] = useState(!ownsEditor());
  const latestProfile = useRef(profile);
  latestProfile.current = profile;
  const [notice, setNotice] = useState<{ msg: string; undo?: () => void; n: number } | null>(null);
  const [focusReq, setFocusRequest] = useState<{ id: string; n: number } | null>(null);
  useEffect(() => onEditorConflict(() => setEditorConflict(true)), []);
  // Always edit a clone so autosave and Undo can retain the previous snapshot.
  const update = useCallback((fn: (d: Profile) => void) => {
    if (!ownsEditor()) {
      setEditorConflict(true);
      return;
    }
    setProfile((prev) => {
      const d = structuredClone(prev);
      fn(d);
      d.languages = uniqueLanguages(d.languages);
      if (d.guide?.stage && d.guide.stage > 0) d.resumeGuide = structuredClone(d.guide);
      d.updatedAt = Math.max(Date.now(), prev.updatedAt + 1);
      return plainContent(d);
    });
  }, []);
  // Review links still use legacy step IDs; translate them into the guided journey.
  const go = useCallback(
    (legacyStepIndex: number, id?: string) => {
      update((d) => {
        let guide = {
          ...(d.guide ?? INITIAL_GUIDE),
          stage: [0, 1, 2, 3, 5, 6, 7][legacyStepIndex] ?? 0,
          question:
            ['role', 'role', 'name', 'roles', 'extras', 'review', 'design'][legacyStepIndex] ??
            'role',
          item: '',
          edu: '',
        };
        if (id?.startsWith('f-')) {
          guide.stage = 2;
          guide.question = id.slice(2) === 'name' ? 'name' : 'contact';
        }
        if (id === 'g-role') {
          guide.stage = 1;
          guide.question = 'role';
        }
        if (id === 'g-ad') {
          guide.stage = 1;
          guide.question = 'ad';
        }
        if (id === 'skill-input') {
          guide.stage = 8;
          guide.question = 'skills';
        }
        if (id === 'add-lang') {
          guide.stage = 8;
          guide.question = 'languages';
        }
        if (id === 'add-edu') {
          guide.stage = 4;
          guide.question = 'education';
        }
        if (id === 'add-link') {
          guide.stage = 2;
          guide.question = 'contact';
        }
        if (id === 'summary') {
          guide.stage = 6;
          guide.question = 'summary';
        }
        const item = d.experience.find(
          (x) =>
            id?.startsWith(`x-${x.id}-`) || id?.startsWith(`b-${x.id}-`) || id === `coach-${x.id}`,
        );
        if (item) {
          guide.stage = item.kind === 'work' ? 3 : 5;
          guide.item = item.id;
          const field = id?.startsWith('x-') ? id.slice(`x-${item.id}-`.length) : 'writing';
          guide.question = `item-${['title', 'org', 'start', 'end'].includes(field) ? field : 'writing'}`;
        }
        const edu = d.education.find((x) => id?.startsWith(`ed-${x.id}-`));
        if (edu) {
          guide.stage = 4;
          guide.edu = edu.id;
          guide.question = `edu-${id!.slice(`ed-${edu.id}-`.length)}`;
        }
        d.guide = guide;
        d.step = legacyStepIndex;
      });
      setFocusRequest(id ? { id, n: Date.now() } : null);
    },
    [update],
  );
  useEffect(() => {
    trackUsage('visit');
  }, []);
  // "Save as PDF" names the file after the page title: use the person's name, not "CV Studio".
  useEffect(() => {
    const name = profile.personal.name.trim();
    const cvWord = profile.cvLang === 'he' ? 'קורות חיים' : 'CV';
    const title = name ? `${safeFileName(name, 40)} ${cvWord}` : cvWord;
    let previous = '';
    const before = () => {
      previous = document.title;
      document.title = title;
    };
    const after = () => {
      if (previous) document.title = previous;
    };
    window.addEventListener('beforeprint', before);
    window.addEventListener('afterprint', after);
    return () => {
      window.removeEventListener('beforeprint', before);
      window.removeEventListener('afterprint', after);
    };
  }, [profile.personal.name, profile.cvLang]);
  useEffect(() => {
    if (profile.step > 0) trackUsage('started');
    if (
      (profile.guide?.stage === 7 || (!profile.guide && profile.step === 6)) &&
      profile.personal.name.trim() &&
      (profile.experience.some((x) => x.bullets.length) ||
        profile.education.some((x) => x.title.trim()) ||
        profile.summary.trim())
    )
      trackUsage('ready');
  }, [profile]);
  useEffect(() => {
    if (isFirstRender.current) {
      isFirstRender.current = false;
      return;
    }
    if (!ownsEditor()) {
      setEditorConflict(true);
      return;
    }
    // Write the recovery journal immediately, then debounce the IndexedDB copy.
    const journal = saveDraft(profile);
    setSaveStatus('saving');
    let active = true;
    const commit = () =>
      saveProfile(profile).then((ok) => {
        if (active) {
          setSaveStatus(ok ? 'saved' : 'failed');
          if (ok) setSavedAt(profile.updatedAt);
          if (!ownsEditor()) setEditorConflict(true);
        }
      });
    const timer = journal ? setTimeout(commit, 400) : null;
    if (!journal) void commit();
    return () => {
      active = false;
      if (timer) clearTimeout(timer);
    };
  }, [profile]);
  useEffect(() => {
    const flush = () => {
      if (ownsEditor()) void saveProfile(latestProfile.current);
    };
    window.addEventListener('pagehide', flush);
    const hidden = () => {
      if (document.visibilityState === 'hidden') flush();
    };
    document.addEventListener('visibilitychange', hidden);
    return () => {
      window.removeEventListener('pagehide', flush);
      document.removeEventListener('visibilitychange', hidden);
    };
  }, []);
  useEffect(() => {
    if (profile.guide?.stage && profile.guide.stage > 0) void requestPersistentStorage();
  }, [profile.guide?.stage]);
  useEffect(() => {
    document.documentElement.lang = profile.uiLang;
    document.documentElement.dir = profile.uiLang === 'he' ? 'rtl' : 'ltr';
  }, [profile.uiLang]);
  useEffect(() => {
    if (!focusReq) return;
    const timer = setTimeout(() => {
      const el = document.getElementById(focusReq.id);
      el?.scrollIntoView({ block: 'center', behavior: 'smooth' });
      el?.focus();
    }, 60);
    return () => clearTimeout(timer);
  }, [focusReq]);
  const toast = useCallback(
    (msg: string, undo?: () => void) => setNotice({ msg, undo, n: Date.now() }),
    [],
  );
  useEffect(() => {
    if (notice) {
      const timer = setTimeout(() => setNotice(null), 7000);
      return () => clearTimeout(timer);
    }
  }, [notice]);
  // A saved version printed instead of the draft, only while its print dialog is open.
  const [printOverride, PrintOverride] = useState<Profile | null>(null);
  const printCv = useCallback((cv: Profile, title: string) => {
    PrintOverride(cv);
    window.setTimeout(() => {
      const reset = () => {
        PrintOverride(null);
        window.removeEventListener('afterprint', reset);
      };
      window.addEventListener('afterprint', reset);
      printPage(title);
      window.setTimeout(reset, 1500);
    }, 80);
  }, []);
  const api: AppApi = useMemo(
    () => ({ p: profile, update, go, toast, pages, setPages, focusReq, printCv }),
    [profile, update, go, toast, pages, focusReq, printCv],
  );
  return (
    <UiLang.Provider value={profile.uiLang}>
      <AppCtx.Provider value={api}>
        <style>{CV_CSS}</style>
        {editorConflict && (
          <aside className="tab-conflict" role="alert">
            <h2>
              {profile.uiLang === 'he'
                ? 'הטיוטה פתוחה לעריכה בלשונית אחרת'
                : 'This draft is being edited in another tab'}
            </h2>
            <p>
              {profile.uiLang === 'he'
                ? 'העריכה כאן נעצרה כדי לא לדרוס שינויים. אפשר לטעון את הטיוטה העדכנית, או להוריד עותק מהלשונית הזו.'
                : 'Editing is paused here to avoid overwriting changes. Reload the latest draft or download a copy of this tab.'}
            </p>
            <div className="row">
              <button className="btn primary" onClick={() => location.reload()}>
                {profile.uiLang === 'he' ? 'טעינת הטיוטה העדכנית' : 'Load latest draft'}
              </button>
              <button
                className="btn"
                onClick={() =>
                  saveFile('cv-studio-tab-backup.json', backupJSON(profile), 'application/json')
                }
              >
                {profile.uiLang === 'he' ? 'הורדת עותק מהלשונית הזו' : 'Download this tab’s copy'}
              </button>
            </div>
          </aside>
        )}
        <fieldset className="editor-content" disabled={editorConflict}>
          <NavigationSync />
          <Studio saved={saveStatus} savedAt={savedAt} />
        </fieldset>
        {notice && (
          <div className="toast" role="status">
            <div>
              <span>{notice.msg}</span>
              {notice.undo && (
                <button
                  className="btn small"
                  onClick={() => {
                    notice.undo?.();
                    setNotice(null);
                  }}
                >
                  {profile.uiLang === 'he' ? 'ביטול' : 'Undo'}
                </button>
              )}
            </div>
          </div>
        )}
        <div className="print-root">
          {(printOverride ?? profile).design.fit ? (
            <style>{'@media print{@page{size:A4;margin:10mm 11mm}}'}</style>
          ) : null}
          <CvDocument profile={printOverride ?? profile} />
        </div>
      </AppCtx.Provider>
    </UiLang.Provider>
  );
}
