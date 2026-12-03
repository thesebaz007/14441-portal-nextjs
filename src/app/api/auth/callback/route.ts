import { NextResponse, type NextRequest } from "next/server";
import { installationOctokit } from "@/lib/github/client";
import { config } from "@/lib/config";
import { SESSION_COOKIE, SESSION_HOURS, signSession, STATE_COOKIE } from "@/lib/session";

/**
 * OAuth callback of the GitHub App. The user token is used once to learn who
 * signed in and then dropped: the portal reads GitHub only with the App's
 * installation token, and only org members get a session.
 */
export async function GET(req: NextRequest) {
  const c = config();
  const fail = (reason: string) => {
    const res = NextResponse.redirect(`${c.portalUrl}/login?error=${reason}`);
    res.cookies.delete({ name: STATE_COOKIE, path: "/api/auth" });
    return res;
  };

  // With AUTH_PROVIDER=entra, GitHub OAuth is closed so it cannot bypass the Entra assignment.
  if (c.authProvider !== "github") return fail("config");

  const code = req.nextUrl.searchParams.get("code");
  const state = req.nextUrl.searchParams.get("state");
  if (!code || !state || state !== req.cookies.get(STATE_COOKIE)?.value) return fail("state");

  const tokenRes = await fetch("https://github.com/login/oauth/access_token", {
    method: "POST",
    headers: { Accept: "application/json", "Content-Type": "application/json" },
    body: JSON.stringify({
      client_id: c.clientId,
      client_secret: c.clientSecret,
      code,
      redirect_uri: `${c.portalUrl}/api/auth/callback`,
    }),
    cache: "no-store",
  });
  const token = (await tokenRes.json()) as { access_token?: string };
  if (!token.access_token) return fail("oauth");

  const userRes = await fetch("https://api.github.com/user", {
    headers: {
      Authorization: `Bearer ${token.access_token}`,
      Accept: "application/vnd.github+json",
    },
    cache: "no-store",
  });
  if (!userRes.ok) return fail("oauth");
  const gh = (await userRes.json()) as { login: string; name: string | null; avatar_url: string };

  try {
    const o = await installationOctokit();
    // 204 when the user is a member; throws on 404 or 302.
    await o.request("GET /orgs/{org}/members/{username}", { org: c.org, username: gh.login });
  } catch {
    return fail("not-member");
  }

  const jwt = await signSession(
    { login: gh.login, name: gh.name, avatarUrl: gh.avatar_url },
    c.sessionSecret,
  );
  const res = NextResponse.redirect(`${c.portalUrl}/`);
  res.cookies.delete({ name: STATE_COOKIE, path: "/api/auth" });
  res.cookies.set(SESSION_COOKIE, jwt, {
    httpOnly: true,
    secure: c.portalUrl.startsWith("https://"),
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_HOURS * 3600,
  });
  return res;
}
