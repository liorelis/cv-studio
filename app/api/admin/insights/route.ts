import { authorizeAdmin, database, json } from '../../../../lib/site-server';
import { buildInsightsExport, parseDays, type ReadOnlyDb } from '../../../../lib/insights-export';

// Read-only aggregate export for periodic reviews. Admin only; never writes to the database
// (unlike GET /api/admin, it does not record an admin exclusion).
export async function GET(request: Request) {
  const denied = await authorizeAdmin();
  if (denied) return denied;
  const params = new URL(request.url).searchParams;
  const days = parseDays(params.get('days'));
  if (days === null) return json({ error: 'invalid' }, 400);
  try {
    const report = await buildInsightsExport(database() as unknown as ReadOnlyDb, days);
    const headers: Record<string, string> = {};
    if (params.get('download') === '1') {
      const day = report.generatedAt.slice(0, 10);
      headers['Content-Disposition'] =
        `attachment; filename="cv-studio-insights-${day}-${days}d.json"`;
    }
    return json(report, 200, headers);
  } catch {
    return json({ error: 'unavailable' }, 503);
  }
}

export function POST() {
  return json({ error: 'read_only' }, 405, { Allow: 'GET' });
}
