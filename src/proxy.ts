import { createServerClient } from '@supabase/ssr';
import { NextResponse, type NextRequest } from 'next/server';
import { isIdle, isPassivePath } from '@/lib/domain/auth/policy';

/** Paths that need no sign-in. Everything else redirects to /login. */
const PUBLIC_PATHS = ['/login', '/verify'];
const SEEN_COOKIE = 'clinic_seen';
const IDLE_COOKIE = 'clinic_idle_min';

function isPublic(pathname: string): boolean {
  return PUBLIC_PATHS.some((p) => pathname === p || pathname.startsWith(`${p}/`));
}

/**
 * Runs before every page. Refreshes the Supabase session cookies, sends signed-out visitors to /login and signs out
 * staff who have been idle longer than the school's limit (the limit is copied into a cookie at sign-in).
 */
export async function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;

  const requestHeaders = new Headers(request.headers);
  requestHeaders.set('x-pathname', pathname);
  let response = NextResponse.next({ request: { headers: requestHeaders } });

  const supabase = createServerClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll: (list) => {
        list.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request: { headers: requestHeaders } });
        list.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
      },
    },
  });

  // verifies the token with Supabase (and refreshes it when due); never trust getSession() on the server
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (isPublic(pathname)) return response;

  const redirectToLogin = (reason?: string) => {
    const url = request.nextUrl.clone();
    url.pathname = '/login';
    url.search = '';
    if (reason) url.searchParams.set('reason', reason);
    else if (pathname !== '/') url.searchParams.set('next', `${pathname}${search}`);
    const redirect = NextResponse.redirect(url);
    // keep any refreshed auth cookies on the redirect
    response.cookies.getAll().forEach((c) => redirect.cookies.set(c));
    return redirect;
  };

  // scripts calling our own API get a plain 401, not the sign-in page
  const isApi = pathname.startsWith('/api/');
  if (!user) return isApi ? NextResponse.json({ error: 'signed_out' }, { status: 401 }) : redirectToLogin();

  const idleMinutes = Number(request.cookies.get(IDLE_COOKIE)?.value ?? 30);
  const seen = request.cookies.get(SEEN_COOKIE)?.value;
  const now = Date.now();
  if (isIdle(seen ? Number(seen) : null, now, Number.isFinite(idleMinutes) && idleMinutes > 0 ? idleMinutes : 30)) {
    await supabase.auth.signOut();
    if (isApi) return NextResponse.json({ error: 'idle' }, { status: 401 });
    const redirect = redirectToLogin('idle');
    redirect.cookies.delete(SEEN_COOKIE);
    return redirect;
  }
  // background polling must not keep an idle session alive
  if (!isPassivePath(pathname)) {
    response.cookies.set(SEEN_COOKIE, String(now), { httpOnly: true, sameSite: 'lax', secure: process.env.NODE_ENV === 'production', path: '/' });
  }
  return response;
}

export const config = {
  // everything except Next internals, static files and the favicon
  matcher: ['/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico|woff2?)$).*)'],
};
