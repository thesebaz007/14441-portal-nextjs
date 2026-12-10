import { connection, NextResponse, type NextRequest } from "next/server";
import { config } from "@/lib/config";
import { authority, decodeFlow, ENTRA_FLOW_COOKIE, tokenRequestBody, verifyIdToken } from "@/lib/entra";
import { SESSION_COOKIE, SESSION_HOURS, signSession } from "@/lib/session";

/**
 * OIDC callback for Microsoft Entra ID. Entra only issues a code to users assigned to the
 * enterprise app (assignment required); the portal verifies the id_token and keeps only who
 * signed in. No Entra token is stored. GitHub is still read with the App's installation token.
 */
export async function GET(req: NextRequest) {
  await connection(); // per request: never prerendered, settings read at runtime
  const c = config();
  const fail = (reason: string) => {
    const res = NextResponse.redirect(`${c.portalUrl}/login?error=${reason}`);
    res.cookies.delete({ name: ENTRA_FLOW_COOKIE, path: "/api/auth" });
    return res;
  };
  if (c.authProvider !== "entra") return fail("config");

  const p = req.nextUrl.searchParams;
  // e.g. AADSTS50105: the user is not assigned to the app.
  if (p.get("error")) return fail(p.get("error_description")?.includes("AADSTS50105") ? "not-assigned" : "entra");

  const flow = decodeFlow(req.cookies.get(ENTRA_FLOW_COOKIE)?.value);
  const code = p.get("code");
  if (!flow || !code || p.get("state") !== flow.state) return fail("state");

  const redirectUri = `${c.portalUrl}/api/auth/entra/callback`;
  const tokenRes = await fetch(`${authority(c.entra.tenantId)}/oauth2/v2.0/token`, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: tokenRequestBody(c.entra, code, flow.verifier, redirectUri),
    cache: "no-store",
  });
  const token = (await tokenRes.json().catch(() => ({}))) as { id_token?: string };
  if (!tokenRes.ok || !token.id_token) return fail("entra");

  const user = await verifyIdToken(token.id_token, c.entra, flow.nonce);
  if (!user) return fail("entra");

  const jwt = await signSession({ login: user.username, name: user.name, avatarUrl: "" }, c.sessionSecret);
  const res = NextResponse.redirect(`${c.portalUrl}/`);
  res.cookies.delete({ name: ENTRA_FLOW_COOKIE, path: "/api/auth" });
  res.cookies.set(SESSION_COOKIE, jwt, {
    httpOnly: true,
    secure: c.portalUrl.startsWith("https://"),
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_HOURS * 3600,
  });
  return res;
}
