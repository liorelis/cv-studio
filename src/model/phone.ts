/** Israeli phone numbers typed as plain digits come out in the usual written form:
 * 0501234567 -> 050-123-4567, 031234567 -> 03-123-4567, +972501234567 -> +972-50-123-4567.
 * Anything else (foreign numbers, extensions) is returned as typed. */
/** intl: show an Israeli number in international form (+972 50 123 4567), as English CVs expect. */
export function formatPhone(raw: string, intlOut = false): string {
  const typed = raw.trim();
  const compact = typed.replace(/[\s\-().]/g, '');
  const intl = /^(\+|00)972/.test(compact);
  const digits = intl ? compact.replace(/^(\+|00)972/, '').replace(/^0/, '') : compact;
  if (!/^\d+$/.test(digits)) return typed;
  const national = intl ? '0' + digits : digits;
  let parts: string[] | null = null;
  if (/^0(5\d|7\d)\d{7}$/.test(national))
    parts = [national.slice(0, 3), national.slice(3, 6), national.slice(6)];
  else if (/^0[2-489]\d{7}$/.test(national))
    parts = [national.slice(0, 2), national.slice(2, 5), national.slice(5)];
  else if (/^1[5-9]00\d{6}$/.test(national))
    parts = [national.slice(0, 1), national.slice(1, 4), national.slice(4, 7), national.slice(7)];
  if (!parts) return typed;
  if (intlOut && parts.length === 3) return `+972 ${parts[0].slice(1)} ${parts[1]} ${parts[2]}`;
  return intl && parts.length === 3
    ? `+972-${parts[0].slice(1)}-${parts[1]}-${parts[2]}`
    : parts.join('-');
}
