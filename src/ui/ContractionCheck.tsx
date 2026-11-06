import { useT } from '../i18n';
import { useApp } from './controls';
import { expandContractions, findContractions } from '../model/text';
import type { Profile } from '../model/types';

/** Under a text with "you're", "can't" and the like: offers the full form, applied only on click. */
export function ContractionCheck({
  value,
  onReplace,
  quiet,
}: {
  value: string;
  onReplace: (v: string) => void;
  quiet?: boolean;
}) {
  const { toast } = useApp();
  const t = useT();
  const found = findContractions(value);
  if (!found.length) return null;
  const fixed = expandContractions(value);
  const list = [...new Set(found)].slice(0, 4).join(', ');
  return (
    <div className={`caps-check contraction-check${quiet ? ' compact' : ''}`} role="status">
      <p>
        {t('בקורות חיים כותבים בלי קיצורים: ', 'CVs are written without contractions: ')}
        <bdi dir="ltr">{list}</bdi>.
      </p>
      <div className="row">
        <button
          type="button"
          className="btn small primary"
          onClick={() => {
            onReplace(fixed);
            toast(t('הקיצורים הוחלפו. אפשר לבטל.', 'Contractions expanded. You can undo.'), () =>
              onReplace(value),
            );
          }}
        >
          {t('לכתוב במלואו', 'Write in full')}
        </button>
      </div>
    </div>
  );
}

/** Every CV text with contractions, for one "fix all" in the review. */
export function contractionFields(
  p: Profile,
): { value: string; set: (d: Profile, v: string) => void }[] {
  const out: { value: string; set: (d: Profile, v: string) => void }[] = [];
  if (findContractions(p.summary).length)
    out.push({
      value: p.summary,
      set: (d, v) => {
        d.summary = v;
      },
    });
  for (const e of p.experience)
    for (const b of e.bullets)
      if (findContractions(b.text).length)
        out.push({
          value: b.text,
          set: (d, v) => {
            const x = d.experience.find((y) => y.id === e.id)?.bullets.find((y) => y.id === b.id);
            if (x) x.text = v;
          },
        });
  for (const e of p.education)
    if (findContractions(e.note).length)
      out.push({
        value: e.note,
        set: (d, v) => {
          const x = d.education.find((y) => y.id === e.id);
          if (x) x.note = v;
        },
      });
  p.extra.forEach((x, i) => {
    if (findContractions(x).length)
      out.push({
        value: x,
        set: (d, v) => {
          d.extra[i] = v;
        },
      });
  });
  return out;
}

export function ContractionReview() {
  const { p, update, toast } = useApp();
  const t = useT();
  const list = contractionFields(p);
  if (!list.length) return null;
  const before = structuredClone({
    summary: p.summary,
    experience: p.experience,
    education: p.education,
    extra: p.extra,
  });
  const words = [...new Set(list.flatMap((x) => findContractions(x.value)))].slice(0, 6).join(', ');
  return (
    <section className="caps-check caps-review" aria-label={t('קיצורים', 'Contractions')}>
      <p>
        <b>
          {t(
            list.length === 1 ? 'בשורה אחת יש קיצור:' : `ב-${list.length} שורות יש קיצורים:`,
            list.length === 1
              ? 'One line has a contraction:'
              : `${list.length} lines have contractions:`,
          )}
        </b>{' '}
        <bdi dir="ltr">{words}</bdi>. {t('בקורות חיים כותבים במלואו.', 'CVs spell them out.')}
      </p>
      <div className="row">
        <button
          type="button"
          className="btn small"
          onClick={() => {
            update((d) => {
              for (const x of list) x.set(d, expandContractions(x.value));
            });
            toast(t('תוקן בכל המסמך. אפשר לבטל.', 'Fixed throughout. You can undo.'), () =>
              update((d) => {
                d.summary = before.summary;
                d.experience = before.experience;
                d.education = before.education;
                d.extra = before.extra;
              }),
            );
          }}
        >
          {t('לתקן בכולן', 'Fix all')}
        </button>
      </div>
    </section>
  );
}
