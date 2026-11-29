import { NextResponse, type NextRequest } from "next/server";

const SESSION_COOKIE = "sipak_session";

const PROTECTED_PREFIXES = ["/dashboard", "/requests", "/rooms", "/calendar", "/documents", "/notifications", "/profile", "/admin", "/leadership"];
const AUTH_PAGES = ["/login", "/register", "/forgot-password", "/reset-password"];

/**
 * Middleware hanya memeriksa keberadaan cookie sesi (cepat dan ringan).
 * Otorisasi berbasis peran tetap diperiksa ulang di server (layout/halaman/API).
 */
export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const hasSession = Boolean(request.cookies.get(SESSION_COOKIE)?.value);

  const isProtected = PROTECTED_PREFIXES.some((prefix) => pathname.startsWith(prefix));
  const isAuthPage = AUTH_PAGES.some((page) => pathname === page);

  if (isProtected && !hasSession) {
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    url.search = "";
    url.searchParams.set("next", pathname);
    return NextResponse.redirect(url);
  }

  if (isAuthPage && hasSession) {
    const url = request.nextUrl.clone();
    url.pathname = "/dashboard";
    url.search = "";
    return NextResponse.redirect(url);
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!api|_next/static|_next/image|favicon.ico).*)"],
};
