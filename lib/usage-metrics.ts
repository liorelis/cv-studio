// Admin reporting queries. All current reports must apply the same admin exclusions.
// Legacy counts remain separate; a reset changes the reporting window, not stored events.

// Both overview and daily counts must use the same exclusion policy.
export const INCLUDED_USAGE =
  'usage_v2 WHERE visitor NOT IN (SELECT visitor FROM usage_exclusions)';
export const USAGE_STATS = `SELECT COUNT(DISTINCT CASE WHEN event = 'visit' THEN visitor END) AS visitors,
 COUNT(DISTINCT CASE WHEN event = 'visit' THEN session END) AS sessions,
 COUNT(DISTINCT CASE WHEN event = 'started' THEN session END) AS started,
 COUNT(DISTINCT CASE WHEN event = 'ready' THEN session END) AS ready,
 COUNT(DISTINCT CASE WHEN event IN ('export_pdf', 'export_word') THEN session END) AS exports
 FROM ${INCLUDED_USAGE}`;
export const USAGE_DAILY = `SELECT strftime('%Y-%m-%d', created_at / 1000, 'unixepoch') AS day,
 COUNT(DISTINCT visitor) AS visitors, COUNT(DISTINCT session) AS sessions
 FROM ${INCLUDED_USAGE} AND event = 'visit' AND created_at > ? GROUP BY day ORDER BY day DESC LIMIT 30`;
export const LEGACY_STATS =
  "SELECT COUNT(DISTINCT CASE WHEN event = 'visit' THEN visitor END) AS visitors, COUNT(DISTINCT CASE WHEN event = 'visit' THEN session END) AS sessions FROM usage_events";

// Reset changes only the reporting boundary. Historical records are retained.
export const USAGE_STATS_SINCE = USAGE_STATS + ' AND created_at >= ?';
export const USAGE_DAILY_SINCE = USAGE_DAILY.replace(
  'GROUP BY day',
  'AND created_at >= ? GROUP BY day',
);
export const USAGE_BROWSERS = `SELECT COALESCE(b.browser,'Unknown') AS browser,
 COUNT(DISTINCT u.visitor) AS visitors, COUNT(DISTINCT u.session) AS sessions
 FROM usage_v2 u LEFT JOIN usage_browser b ON b.session=u.session
 WHERE u.event='visit' AND u.created_at >= ? AND u.visitor NOT IN (SELECT visitor FROM usage_exclusions)
 GROUP BY COALESCE(b.browser,'Unknown') ORDER BY sessions DESC, browser`;
export const USAGE_DEVICES = `SELECT COALESCE(b.device,'unknown') AS device,
 COUNT(DISTINCT u.visitor) AS visitors, COUNT(DISTINCT u.session) AS sessions
 FROM usage_v2 u LEFT JOIN usage_browser b ON b.session=u.session
 WHERE u.event='visit' AND u.created_at >= ? AND u.visitor NOT IN (SELECT visitor FROM usage_exclusions)
 GROUP BY COALESCE(b.device,'unknown') ORDER BY sessions DESC, device`;
