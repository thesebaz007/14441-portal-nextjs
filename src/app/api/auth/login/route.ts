import { connection, NextResponse } from "next/server";
import { config } from "@/lib/config";
import { STATE_COOKIE } from "@/lib/session";

export async function GET() {
  await connection(); // per request: fresh state and runtime settings
  const c = config();
  if (!c.clientId) {
    return NextResponse.redirect(`${c.portalUrl}/login?error=config`);
  }
  const state = crypto.randomUUID();
  const url = new URL("https://github.com/login/oauth/authorize");
  url.searchParams.set("client_id", c.clientId);
  url.searchParams.set("redirect_uri", `${c.portalUrl}/api/auth/callback`);
  url.searchParams.set("state", state);
  url.searchParams.set("allow_signup", "false");
  const res = NextResponse.redirect(url);
  res.cookies.set(STATE_COOKIE, state, {
    httpOnly: true,
    secure: c.portalUrl.startsWith("https://"),
    sameSite: "lax",
    path: "/api/auth",
    maxAge: 600,
  });
  return res;
}
