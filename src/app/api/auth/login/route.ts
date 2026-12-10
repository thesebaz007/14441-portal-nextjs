import { connection, NextResponse } from "next/server";
import { config } from "@/lib/config";
import { authorizeUrl, ENTRA_FLOW_COOKIE, encodeFlow, newFlow } from "@/lib/entra";
import { STATE_COOKIE } from "@/lib/session";

export async function GET() {
  await connection(); // per request: fresh state and runtime settings
  const c = config();
  const cookie = {
    httpOnly: true,
    secure: c.portalUrl.startsWith("https://"),
    sameSite: "lax" as const,
    path: "/api/auth",
    maxAge: 600,
  };

  if (c.authProvider === "entra") {
    const { tenantId, clientId, clientSecret } = c.entra;
    if (!tenantId || !clientId || !clientSecret) {
      return NextResponse.redirect(`${c.portalUrl}/login?error=config`);
    }
    const flow = newFlow();
    const res = NextResponse.redirect(await authorizeUrl(c.entra, flow, `${c.portalUrl}/api/auth/entra/callback`));
    res.cookies.set(ENTRA_FLOW_COOKIE, encodeFlow(flow), cookie);
    return res;
  }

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
  res.cookies.set(STATE_COOKIE, state, cookie);
  return res;
}
