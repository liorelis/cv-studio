export type WorkPeriod = {
  org: string;
  start: string;
  end: string;
  status: string;
  current: boolean;
};
type Key = 'start' | 'end' | 'status' | 'org';
const datePattern =
  '(?:\\d{1,2}[/.]\\d{1,2}[/.](?:19|20)\\d{2}|\\d{1,2}[/.](?:19|20)\\d{2}|(?:19|20)\\d{2}-\\d{1,2})';
export function normalisePeriodDate(value: string): string {
  const s = value.trim();
  let m = s.match(/^(\d{1,2})[/.](\d{1,2})[/.]((?:19|20)\d{2})$/);
  if (m) {
    const day = +m[1],
      month = +m[2],
      year = +m[3];
    return month >= 1 &&
      month <= 12 &&
      day >= 1 &&
      day <= new Date(Date.UTC(year, month, 0)).getUTCDate()
      ? `${m[3]}-${m[2].padStart(2, '0')}`
      : '';
  }
  m = s.match(/^(\d{1,2})[/.]((?:19|20)\d{2})$/);
  if (m) return +m[1] >= 1 && +m[1] <= 12 ? `${m[2]}-${m[1].padStart(2, '0')}` : '';
  m = s.match(/^((?:19|20)\d{2})-(\d{1,2})$/);
  return m && +m[2] >= 1 && +m[2] <= 12 ? `${m[1]}-${m[2].padStart(2, '0')}` : '';
}
const emptyEnd = (s: string) => /^(?:[-–—]|עד\s*היום|היום|נוכחי|present|current)?$/i.test(s.trim());
function period(fields: Partial<Record<Key, string>>): WorkPeriod | null {
  const org = (fields.org || '').trim().slice(0, 200);
  const start = normalisePeriodDate(fields.start || '');
  if (!start) return null;
  const rawEnd = (fields.end || '').trim();
  const current = emptyEnd(rawEnd);
  // Unreadable nonempty end dates remain visible for correction, never converted to current employment.
  return {
    org,
    start,
    end: current ? '' : normalisePeriodDate(rawEnd) || rawEnd.slice(0, 40),
    status: (fields.status || '').trim().slice(0, 200),
    current,
  };
}
function header(value: string): Key | null {
  const s = value.replace(/[\s:"״'׳]/g, '');
  if (/^(?:מתאריך|תאריךהתחלה|תחילתתקופה|תחילתעיסוק|תחילתעבודה|מ)$/.test(s)) return 'start';
  if (/^(?:עדתאריך|תאריךסיום|סיוםתקופה|סיוםעיסוק|סיוםעבודה|עד)$/.test(s)) return 'end';
  if (/^(?:תיאורהעיסוק|תאורהעיסוק|סוגהעיסוק|עיסוק|מעמד)$/.test(s)) return 'status';
  if (/^(?:שםה?מעביד|שםה?מעסיק|מעביד|מעסיק)$/.test(s)) return 'org';
  return null;
}
function table(lines: string[]): WorkPeriod[] {
  // Tab-separated clipboard data preserves empty columns and supports RTL/reversed column order.
  for (let i = 0; i < lines.length; i++) {
    const cells = lines[i].split(/\t|\s*\|\s*| {2,}/);
    const keys = cells.map(header);
    if (!keys.includes('start') || !keys.includes('org')) continue;
    const rows: WorkPeriod[] = [];
    for (const line of lines.slice(i + 1)) {
      if (!line.trim()) continue;
      const values = line.split(/\t|\s*\|\s*| {2,}/);
      const fields: Partial<Record<Key, string>> = {};
      keys.forEach((key, index) => {
        if (key) fields[key] = values[index] || '';
      });
      const row = period(fields);
      if (row) rows.push(row);
    }
    if (rows.length) return rows;
  }
  return [];
}
function labelled(text: string): WorkPeriod[] {
  const label =
    /מתאריך|תאריך\s*התחלה|תחילת\s*(?:תקופה|עיסוק|עבודה)|עד\s*תאריך|תאריך\s*סיום|סיום\s*(?:תקופה|עיסוק|עבודה)|ת(?:יא|א)ור\s*העיסוק|סוג\s*העיסוק|שם\s*ה?(?:מעביד|מעסיק)/g;
  const tokens = [...text.matchAll(label)];
  const result: WorkPeriod[] = [];
  let fields: Partial<Record<Key, string>> = {};
  for (let i = 0; i < tokens.length; i++) {
    const token = tokens[i];
    const key = header(token[0]);
    if (!key) continue;
    const value = text
      .slice(token.index! + token[0].length, tokens[i + 1]?.index ?? text.length)
      .replace(/^\s*:\s*/, '')
      .trim();
    if (key === 'start' && fields.start !== undefined) {
      const row = period(fields);
      if (row) result.push(row);
      fields = {};
    }
    fields[key] = value;
  }
  const last = period(fields);
  if (last) result.push(last);
  return result;
}
function unlabelled(lines: string[]): WorkPeriod[] {
  const result: WorkPeriod[] = [];
  const dateStart = new RegExp(`^(${datePattern})(?=\\s|$)`);
  const dateEnd = new RegExp(`^(${datePattern})(?=\\s|$)`);
  const status =
    /^(חייל בשירות קבע|תלמיד במוסד להשכלה גבוהה|תלמיד|סטודנט|שכיר|עצמאי|שירות לאומי|חייל|עובד שכיר|עובד עצמאי)(?:\s+|$)/;
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trim();
    const start = line.match(dateStart);
    if (!start) continue;
    let remainder = line.slice(start[0].length).trim();
    let end = '';
    const e = remainder.match(dateEnd);
    if (e) {
      end = e[1];
      remainder = remainder.slice(e[0].length).trim();
    } else if (/^(?:[-–—]|עד\s*היום|היום|present)(?:\s|$)/i.test(remainder))
      remainder = remainder.replace(/^(?:[-–—]|עד\s*היום|היום|present)\s*/i, '');
    if (!remainder) {
      // Clipboard columns sometimes arrive as one cell per line, including an empty end-date cell.
      let j = i + 1;
      if (lines[j] !== undefined) {
        const possibleEnd = lines[j].trim();
        if (normalisePeriodDate(possibleEnd)) {
          end = possibleEnd;
          j++;
        } else if (!possibleEnd || /^[-–—]$/.test(possibleEnd)) j++;
      }
      const s = lines[j]?.trim().match(status);
      if (s) {
        const orgLine = lines[j + 1]?.trim() || '';
        const org = !dateStart.test(orgLine) && !header(orgLine) ? orgLine : '';
        const row = period({ start: start[1], end, status: s[1], org });
        if (row) result.push(row);
        i = j + (org ? 1 : 0);
      }
      continue;
    }
    const s = remainder.match(status);
    if (!s) continue;
    let org = remainder.slice(s[0].length).trim();
    if (
      !org &&
      lines[i + 1]?.trim() &&
      !dateStart.test(lines[i + 1].trim()) &&
      !header(lines[i + 1])
    )
      org = lines[++i].trim();
    const row = period({ start: start[1], end, status: s[1], org });
    if (row) result.push(row);
  }
  return result;
}
const financialKey =
  '(?:שכר(?:[ \t]+(?:ברוטו|נטו|חודשי|מבוטח|לחודש|שנתי))?|סכום(?:[ \t]+(?:שכר|הכנסה|תשלום))?|הכנסה(?:[ \t]+(?:חודשית|שנתית|חייבת))?|תשלום|ניכוי|קצבה|salary|wages?|income|amount|gross(?:[ \t]+salary)?|net(?:[ \t]+salary)?)';
const knownLabel =
  '(?:מתאריך|תאריך\\s*התחלה|תחילת\\s*(?:תקופה|עיסוק|עבודה)|עד\\s*תאריך|תאריך\\s*סיום|סיום\\s*(?:תקופה|עיסוק|עבודה)|ת(?:יא|א)ור\\s*העיסוק|סוג\\s*העיסוק|שם\\s*ה?(?:מעביד|מעסיק))';
/** Sanitise before placing pasted text in React state as well as before parsing it.
 * Retain only recognised table columns; remove labelled financial fields and currency amounts.
 */
export function sanitizeHistoryInput(input: string): string {
  const lines = input.slice(0, 40000).replace(/\r\n?/g, '\n').split('\n');
  let columns: number[] | null = null;
  const safe = lines
    .map((line) => {
      const cells = line.split(/\t|\s*\|\s*| {2,}/);
      const keys = cells.map(header);
      if (keys.includes('start') && keys.includes('org')) {
        columns = keys.flatMap((key, index) => (key ? [index] : []));
        return columns.map((i) => cells[i] || '').join('\t');
      }
      if (columns && cells.length > 1) return columns.map((i) => cells[i] || '').join('\t');
      return line;
    })
    .join('\n');
  const fields = new RegExp(
    '(?<![\\p{L}])' +
      financialKey +
      '[ \t]*(?::\\s*|(?=[\\d₪$€]))[\\s\\S]*?(?=\\n|' +
      knownLabel +
      '|$)',
    'giu',
  );
  return safe
    .replace(fields, '')
    .replace(
      /(?:[₪$€]\s*[-+]?\d[\d,. ]*|[-+]?\d[\d,. ]*\s*(?:₪|ש["״]?ח|ILS|NIS|USD|EUR))(?![\p{L}])/giu,
      '',
    );
}
/** Merge only matching, nonempty employer names and compatible statuses with overlapping/adjacent months.
 * Unreadable dates and unnamed employers remain separate for explicit review.
 */
export function mergeConsecutivePeriods(rows: WorkPeriod[]): WorkPeriod[] {
  const month = (s: string) => {
    const n = normalisePeriodDate(s);
    return n ? Number(n.slice(0, 4)) * 12 + Number(n.slice(5)) - 1 : NaN;
  };
  const key = (row: WorkPeriod) =>
    row.org.trim().replace(/\s+/g, ' ').toLocaleLowerCase() +
    '|' +
    row.status
      .trim()
      .toLocaleLowerCase()
      .replace(/^(?:עובד שכיר|שכיר|employee)$/, 'employee');
  const result: { row: WorkPeriod; index: number }[] = [];
  for (const item of rows
    .map((row, index) => ({ row: { ...row }, index }))
    .sort((a, b) => month(a.row.start) - month(b.row.start))) {
    const start = month(item.row.start);
    const end = item.row.current ? Infinity : month(item.row.end);
    const prior =
      item.row.org.trim() && Number.isFinite(start) && !Number.isNaN(end)
        ? result.find(
            (x) =>
              key(x.row) === key(item.row) &&
              !Number.isNaN(x.row.current ? Infinity : month(x.row.end)) &&
              start <= (x.row.current ? Infinity : month(x.row.end)) + 1,
          )
        : undefined;
    if (!prior) {
      result.push(item);
      continue;
    }
    if (item.row.current) {
      prior.row.current = true;
      prior.row.end = '';
    } else if (!prior.row.current && end > month(prior.row.end)) prior.row.end = item.row.end;
    prior.index = Math.min(prior.index, item.index);
  }
  return result.sort((a, b) => a.index - b.index).map((x) => x.row);
}
export function parsePeriods(text: string): WorkPeriod[] {
  const clean = sanitizeHistoryInput(text)
    .replace(/[\u200e\u200f\u202a-\u202e\u2066-\u2069]/g, '')
    .replace(/\u00a0/g, ' ');
  const lines = clean.split('\n');
  const rows = table(lines);
  if (rows.length) return mergeConsecutivePeriods(rows.slice(0, 100));
  const labels = labelled(clean);
  if (labels.length) return mergeConsecutivePeriods(labels.slice(0, 100));
  return mergeConsecutivePeriods(unlabelled(lines).slice(0, 100));
}
