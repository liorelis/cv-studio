import { useEffect, useRef } from 'react';
import { useApp } from '../ui/controls';
import { currentGuide, guideFromHash, STAGE_HASHES, legacyStep } from '../model/navigation';
export function NavigationSync() {
  const { p, update } = useApp();
  const latest = useRef(p);
  latest.current = p;
  const initial = useRef(true);
  const g = currentGuide(p);
  useEffect(() => {
    const read = () => {
      const profile = latest.current;
      const guide = guideFromHash(location.hash, profile, history.state?.cvGuide);
      if (guide && JSON.stringify(guide) !== JSON.stringify(currentGuide(profile)))
        update((d) => {
          d.guide = guide;
          d.step = legacyStep(guide.stage);
        });
    };
    window.addEventListener('popstate', read);
    window.addEventListener('hashchange', read);
    return () => {
      window.removeEventListener('popstate', read);
      window.removeEventListener('hashchange', read);
    };
  }, [update]);
  useEffect(() => {
    const hash = '#' + STAGE_HASHES[g.stage];
    const state = { ...history.state, cvGuide: g };
    if (initial.current || location.hash === hash) {
      history.replaceState(state, '', hash);
      initial.current = false;
    } else history.pushState(state, '', hash);
  }, [g.stage, g.question, g.item, g.edu, g.persona]);
  return null;
}
