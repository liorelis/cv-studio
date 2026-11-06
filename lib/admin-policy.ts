export const ADMIN_EMAIL = 'liorelis2468@gmail.com';

export function canAdmin(user: { userId: string; email: string } | null): boolean {
  return !!user?.userId && user.email.trim().toLowerCase() === ADMIN_EMAIL;
}

export function sameOrigin(request: Request): boolean {
  const origin = request.headers.get('origin');
  return !!origin && origin === new URL(request.url).origin;
}
