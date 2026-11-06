/** Store only coarse categories, never the raw User-Agent or a fingerprint. */
export function browserFamily(userAgent: string): string {
  const ua = userAgent.slice(0, 1000);
  if (!ua) return 'Unknown';
  if (/Edg(?:e|A|iOS)?\//i.test(ua)) return 'Edge';
  if (/SamsungBrowser\//i.test(ua)) return 'Samsung Internet';
  if (/OPR\/|OPiOS\//i.test(ua)) return 'Opera';
  if (/Firefox\/|FxiOS\//i.test(ua)) return 'Firefox';
  if (/Chrome\/|CriOS\//i.test(ua)) return 'Chrome';
  if (/Safari\//i.test(ua) && /Version\//i.test(ua)) return 'Safari';
  return 'Other';
}
export function deviceFamily(userAgent: string): string {
  if (!userAgent) return 'unknown';
  if (/iPad|Tablet|Android(?!.*Mobile)/i.test(userAgent)) return 'tablet';
  if (/Mobi|iPhone|iPod/i.test(userAgent)) return 'mobile';
  if (/Windows|Macintosh|X11|Linux/i.test(userAgent)) return 'desktop';
  return 'unknown';
}
