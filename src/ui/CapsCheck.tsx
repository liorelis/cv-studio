import { useT } from '../i18n';
import { useApp } from './controls';
import { isShouting, titleCase } from '../model/text';
import type { Profile } from '../model/types';

/** Under a field typed in all capitals: replace with normal capitalisation, or keep it and stop asking. */
export function CapsCheck({ value, onReplace }: { value: string; onReplace: (v: string) => void }) {
  const { p, update, toast } = useApp();
  const t = useT();
  const v = value.trim();
  if (!v || !isShouting(v) || p.keepCaps?.includes(v)) return null;
  const fixed = titleCase(v);
  return (
    <div className="caps-check" role="status">
      <p>
        {t(
          'הטקסט כתוב כולו באותיות גדולות. במסמך זה נראה כמו צעקה ונקרא פחות טוב.',
          'This is all in capitals. In a CV it reads like shouting and is harder to scan.',
        )}
      </p>
      <div className="row">
        <button
          type="button"
          className="btn small primary"
          onClick={() => {
            onReplace(fixed);
            toast(t('הוחלף. אפשר לבטל.', 'Replaced. You can undo.'), () => onReplace(v));
          }}
        >
          {t('להחליף ל-', 'Change to ')}
          <bdi>{fixed}</bdi>
        </button>
        <button
          type="button"
          className="btn small ghost"
          onClick={() =>
            update((d) => {
              d.keepCaps = [...new Set([...(d.keepCaps || []), v])];
            })
          }
        >
          {t('להשאיר באותיות גדולות', 'Keep in capitals')}
        </button>
      </div>
    </div>
  );
}

/** Every field in the CV typed in all capitals, for one "change all" in the review. */
export function shoutingFields(
  p: Profile,
): { where: string; value: string; set: (d: Profile, v: string) => void }[] {
  const out: { where: string; value: string; set: (d: Profile, v: string) => void }[] = [];
  const keep = new Set(p.keepCaps || []);
  const add = (where: string, value: string, set: (d: Profile, v: string) => void) => {
    const v = value.trim();
    if (v && isShouting(v) && !keep.has(v)) out.push({ where, value: v, set });
  };
  add('name', p.personal.name, (d, v) => {
    d.personal.name = v;
  });
  for (const e of p.experience) {
    add('role', e.title, (d, v) => {
      const x = d.experience.find((y) => y.id === e.id);
      if (x) x.title = v;
    });
    add('org', e.org, (d, v) => {
      const x = d.experience.find((y) => y.id === e.id);
      if (x) x.org = v;
    });
  }
  for (const e of p.education) {
    add('edu', e.title, (d, v) => {
      const x = d.education.find((y) => y.id === e.id);
      if (x) x.title = v;
    });
    add('school', e.institution, (d, v) => {
      const x = d.education.find((y) => y.id === e.id);
      if (x) x.institution = v;
    });
  }
  return out;
}

export function CapsReview() {
  const { p, update, toast } = useApp();
  const t = useT();
  const list = shoutingFields(p);
  if (!list.length) return null;
  const before = structuredClone({
    experience: p.experience,
    education: p.education,
    personal: p.personal,
  });
  return (
    <section className="caps-check caps-review" aria-label={t('אותיות גדולות', 'All capitals')}>
      <p>
        <b>
          {t(
            list.length === 1
              ? 'שדה אחד כתוב באותיות גדולות:'
              : `${list.length} שדות כתובים באותיות גדולות:`,
            list.length === 1
              ? 'One field is in all capitals:'
              : `${list.length} fields are in all capitals:`,
          )}
        </b>{' '}
        {list.map((x, i) => (
          <span key={i}>
            {i ? ', ' : ''}
            <bdi>{x.value}</bdi>
          </span>
        ))}
      </p>
      <div className="row">
        <button
          type="button"
          className="btn small"
          onClick={() => {
            update((d) => {
              for (const x of list) x.set(d, titleCase(x.value));
            });
            toast(t('הוחלף בכולם. אפשר לבטל.', 'Changed everywhere. You can undo.'), () =>
              update((d) => {
                d.experience = before.experience;
                d.education = before.education;
                d.personal = before.personal;
              }),
            );
          }}
        >
          {t('להחליף בכולם', 'Change all')}
        </button>
        <button
          type="button"
          className="btn small ghost"
          onClick={() =>
            update((d) => {
              d.keepCaps = [...new Set([...(d.keepCaps || []), ...list.map((x) => x.value)])];
            })
          }
        >
          {t('להשאיר כמו שזה', 'Keep as is')}
        </button>
      </div>
    </section>
  );
}
