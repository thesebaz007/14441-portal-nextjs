import { NextResponse, type NextRequest } from "next/server";
import { readSession, SESSION_COOKIE } from "@/lib/session";

/** Sends anyone without a valid session to /login. Pages check again on the server. */
export async function proxy(req: NextRequest) {
  const appConfigured = Boolean(
    process.env.GITHUB_APP_ID &&
      (process.env.GITHUB_APP_PRIVATE_KEY || process.env.GITHUB_APP_PRIVATE_KEY_FILE),
  );
  if (process.env.PORTAL_DEMO === "1" && !appConfigured) return NextResponse.next();
  if (process.env.NODE_ENV === "development" && process.env.PORTAL_DEV_LOGIN) return NextResponse.next();

  const user = await readSession(
    req.cookies.get(SESSION_COOKIE)?.value,
    process.env.SESSION_SECRET ?? "",
  );
  if (user) return NextResponse.next();

  if (req.nextUrl.pathname.startsWith("/api/")) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }
  const url = req.nextUrl.clone();
  url.pathname = "/login";
  url.search = "";
  return NextResponse.redirect(url);
}

export const config = {
  matcher: [
    "/((?!login|api/auth|api/webhooks|api/health|api/version|_next/static|_next/image|favicon.ico|icon.svg).*)",
  ],
};
