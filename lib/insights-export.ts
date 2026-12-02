// Read-only aggregate export of usage and feedback for periodic reviews.
// It returns counts only: no feedback text, no record or visitor IDs, no CV content.
// Every query is a SELECT; building the export never writes to the database.

type Row = Record<string, unknown>;
type Statement = {
  bind(...values: unknown[]): Statement;
  first<T = Row>(): Promise<T | null>;
  all<T = Row>(): Promise<{ results: T[] }>;
};
export type ReadOnlyDb = { prepare(query: string): Statement };

export const EXPORT_FORMAT = 'cv-studio-insights';
export const EXPORT_VERSION = 1;
export const DEFAULT_DAYS = 7;
export const MAX_DAYS = 90;
const DAY = 86400000;

// Same admin exclusion policy as the dashboard (lib/usage-metrics.ts).
const INCLUDED = 'visitor NOT IN (SELECT visitor FROM usage_exclusions)';

const FUNNEL = `SELECT
 COUNT(DISTINCT CASE WHEN event='visit' THEN visitor END) AS visitors,
 COUNT(DISTINCT CASE WHEN event='visit' THEN session END) AS sessions,
 COUNT(DISTINCT CASE WHEN event='started' THEN session END) AS started,
 COUNT(DISTINCT CASE WHEN event='ready' THEN session END) AS ready,
 COUNT(DISTINCT CASE WHEN event='export_pdf' THEN session END) AS exportPdf,
 COUNT(DISTINCT CASE WHEN event='export_word' THEN session END) AS exportWord,
 COUNT(DISTINCT CASE WHEN event IN ('export_pdf','export_word') THEN session END) AS exportAny
 FROM usage_v2 WHERE ${INCLUDED} AND created_at >= ? AND created_at < ?`;

const FUNNEL_DAILY = `SELECT strftime('%Y-%m-%d', created_at / 1000, 'unixepoch') AS day,
 COUNT(DISTINCT CASE WHEN event='visit' THEN session END) AS sessions,
 COUNT(DISTINCT CASE WHEN event='started' THEN session END) AS started,
 COUNT(DISTINCT CASE WHEN event='ready' THEN session END) AS ready,
 COUNT(DISTINCT CASE WHEN event IN ('export_pdf','export_word') THEN session END) AS exportAny
 FROM usage_v2 WHERE ${INCLUDED} AND created_at >= ? AND created_at < ?
 GROUP BY day ORDER BY day`;

const groupBy = (column: 'browser' | 'device', fallback: string) =>
  `SELECT COALESCE(b.${column},'${fallback}') AS name, COUNT(DISTINCT u.session) AS sessions,
 COUNT(DISTINCT CASE WHEN r.session IS NOT NULL THEN u.session END) AS ready,
 COUNT(DISTINCT CASE WHEN x.session IS NOT NULL THEN u.session END) AS exportAny
 FROM usage_v2 u
 LEFT JOIN usage_browser b ON b.session=u.session
 LEFT JOIN (SELECT DISTINCT session FROM usage_v2 WHERE event='ready') r ON r.session=u.session
 LEFT JOIN (SELECT DISTINCT session FROM usage_v2 WHERE event IN ('export_pdf','export_word')) x ON x.session=u.session
 WHERE u.event='visit' AND u.${INCLUDED} AND u.created_at >= ? AND u.created_at < ?
 GROUP BY name ORDER BY sessions DESC, name`;

const FEEDBACK_GROUPS = `SELECT f.kind AS kind, f.language AS language, f.status AS status,
 CASE WHEN a.feedback_id IS NULL THEN 0 ELSE 1 END AS archived, COUNT(*) AS count
 FROM feedback f LEFT JOIN feedback_archive a ON a.feedback_id=f.id
 WHERE f.created_at >= ? AND f.created_at < ?
 GROUP BY f.kind, f.language, f.status, archived`;

const FEEDBACK_DAILY = `SELECT strftime('%Y-%m-%d', created_at / 1000, 'unixepoch') AS day,
 kind, COUNT(*) AS count FROM feedback WHERE created_at >= ? AND created_at < ?
 GROUP BY day, kind ORDER BY day, kind`;

// Only the known values are reported; anything else is counted as "other" so free text never leaks.
const KINDS = ['suggestion', 'bug', 'other'] as const;
const LANGUAGES = ['he', 'en'] as const;
const STATUSES = ['new', 'reviewing', 'done'] as const;

const num = (value: unknown) => {
  const n = Number(value);
  return Number.isFinite(n) && n > 0 ? Math.floor(n) : 0;
};
const known = <T extends string>(value: unknown, list: readonly T[], fallback: T): T =>
  list.includes(value as T) ? (value as T) : fallback;
const safeLabel = (value: unknown) =>
  typeof value === 'string' && /^[A-Za-z][A-Za-z ]{0,30}$/.test(value) ? value : 'Unknown';
const isDay = (value: unknown): value is string =>
  typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value);
const zeros = <T extends string>(list: readonly T[]) =>
  Object.fromEntries(list.map((key) => [key, 0])) as Record<T, number>;

export function parseDays(value: string | null): number | null {
  if (value === null || value === '') return DEFAULT_DAYS;
  if (!/^\d{1,3}$/.test(value)) return null;
  const days = Number(value);
  return days >= 1 && days <= MAX_DAYS ? days : null;
}

export async function buildInsightsExport(db: ReadOnlyDb, days: number, now = Date.now()) {
  const from = now - days * DAY;
  const range = [from, now] as const;
  const [funnel, daily, browsers, devices, groups, feedbackDaily] = await Promise.all([
    db
      .prepare(FUNNEL)
      .bind(...range)
      .first(),
    db
      .prepare(FUNNEL_DAILY)
      .bind(...range)
      .all(),
    db
      .prepare(groupBy('browser', 'Unknown'))
      .bind(...range)
      .all(),
    db
      .prepare(groupBy('device', 'unknown'))
      .bind(...range)
      .all(),
    db
      .prepare(FEEDBACK_GROUPS)
      .bind(...range)
      .all(),
    db
      .prepare(FEEDBACK_DAILY)
      .bind(...range)
      .all(),
  ]);

  const byKind = zeros(KINDS);
  const byLanguage = zeros(LANGUAGES);
  const byStatus = zeros(STATUSES);
  let total = 0;
  let archived = 0;
  for (const row of groups.results) {
    const count = num(row.count);
    total += count;
    if (num(row.archived)) archived += count;
    byKind[known(row.kind, KINDS, 'other')] += count;
    const language = known(row.language, LANGUAGES, 'he');
    if (row.language === language) byLanguage[language] += count;
    const status = known(row.status, STATUSES, 'new');
    if (row.status === status) byStatus[status] += count;
  }

  const feedbackByDay = new Map<string, Record<(typeof KINDS)[number], number>>();
  for (const row of feedbackDaily.results) {
    if (!isDay(row.day)) continue;
    const entry = feedbackByDay.get(row.day) ?? zeros(KINDS);
    entry[known(row.kind, KINDS, 'other')] += num(row.count);
    feedbackByDay.set(row.day, entry);
  }

  const segment = (rows: Row[]) =>
    rows.map((row) => ({
      name: safeLabel(row.name),
      sessions: num(row.sessions),
      ready: num(row.ready),
      exportAny: num(row.exportAny),
    }));

  return {
    format: EXPORT_FORMAT,
    version: EXPORT_VERSION,
    generatedAt: new Date(now).toISOString(),
    period: { from: new Date(from).toISOString(), to: new Date(now).toISOString(), days },
    privacy:
      'Aggregate counts only. No feedback text, CV content, personal details, or visitor/session/record IDs.',
    definitions: {
      visitors:
        'Distinct browser identities (cookie), not people. One person can count more than once.',
      sessions: 'Distinct browser sessions with a visit in the period.',
      started: 'Sessions that started building a CV.',
      ready: 'Sessions that reached the review/ready point.',
      exportPdf: 'Sessions that requested a PDF export. A request does not prove a saved file.',
      exportWord: 'Sessions that requested a Word export. A request does not prove a saved file.',
      exclusions:
        'Admin browsers are excluded, as in the dashboard. Feedback is counted by submission time.',
      days: 'Days are UTC calendar days.',
    },
    usage: {
      funnel: {
        visitors: num(funnel?.visitors),
        sessions: num(funnel?.sessions),
        started: num(funnel?.started),
        ready: num(funnel?.ready),
        exportPdf: num(funnel?.exportPdf),
        exportWord: num(funnel?.exportWord),
        exportAny: num(funnel?.exportAny),
      },
      daily: daily.results
        .filter((row) => isDay(row.day))
        .map((row) => ({
          day: row.day as string,
          sessions: num(row.sessions),
          started: num(row.started),
          ready: num(row.ready),
          exportAny: num(row.exportAny),
        })),
      browsers: segment(browsers.results),
      devices: segment(devices.results),
    },
    feedback: {
      total,
      archived,
      byKind,
      byLanguage,
      byStatus,
      daily: [...feedbackByDay.entries()].map(([day, counts]) => ({ day, ...counts })),
    },
  };
}
