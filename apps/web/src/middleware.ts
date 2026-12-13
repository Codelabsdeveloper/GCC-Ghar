import { NextResponse, type NextRequest } from "next/server";

const guarded = ["/app", "/provider", "/manage", "/admin"];

export function middleware(request: NextRequest) {
  const path = request.nextUrl.pathname;
  if (!guarded.some((item) => path === item || path.startsWith(`${item}/`))) return NextResponse.next();
  if (request.cookies.get("apniva_session")?.value) return NextResponse.next();
  const login = new URL("/login", request.url);
  login.searchParams.set("next", path);
  return NextResponse.redirect(login);
}

export const config = { matcher: ["/app", "/app/:path*", "/provider", "/provider/:path*", "/manage", "/manage/:path*", "/admin", "/admin/:path*"] };
