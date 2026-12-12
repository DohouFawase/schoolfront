import { NextResponse, type NextRequest } from "next/server";

/** Premier filtre de navigation. La vraie autorisation reste dans Laravel. */
export function proxy(request: NextRequest) {
  let session: { mustChangePassword?: boolean } | null = null;
  try {
    session = JSON.parse(request.cookies.get("sf_session")?.value ?? "null");
  } catch {}

  if (!session) return NextResponse.redirect(new URL("/login", request.url));
  if (session.mustChangePassword && request.nextUrl.pathname !== "/change-password") {
    return NextResponse.redirect(new URL("/change-password", request.url));
  }
  return NextResponse.next();
}

export const config = { matcher: ["/dashboard/:path*", "/change-password"] };
