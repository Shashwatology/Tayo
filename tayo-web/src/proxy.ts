import { NextResponse, type NextRequest } from "next/server";
import { loginPath, sessionCookie, studioRequiresAccount } from "@/lib/account/gate";

// Optimistic only: a cookie that is present is verified by the Studio page itself.
export function proxy(request: NextRequest) {
  if (!studioRequiresAccount() || request.cookies.has(sessionCookie)) return NextResponse.next();
  const { pathname, search } = request.nextUrl;
  return NextResponse.redirect(new URL(loginPath(pathname + search), request.url));
}

export const config = { matcher: ["/studio", "/studio/:path*"] };
