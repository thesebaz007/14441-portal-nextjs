import { createRemoteJWKSet, jwtVerify, type JWTVerifyGetKey } from "jose";

/*
 * Sign-in with Microsoft Entra ID (OpenID Connect, authorization code + PKCE).
 * Pure helpers shared by the login and callback routes; no Next.js imports so node --test can load them.
 * Who may sign in is decided in Entra: the enterprise app has "assignment required" and only the
 * assigned users get a code. The portal also pins the tenant (`tid`) and the audience.
 */

export const ENTRA_FLOW_COOKIE = "portal_entra_flow";
export const ENTRA_SCOPES = "openid profile email";

export type EntraSettings = { tenantId: string; clientId: string; clientSecret: string };
/** What the login route stores (httpOnly, 10 min) and the callback checks. */
export type EntraFlow = { state: string; nonce: string; verifier: string };
export type EntraUser = { oid: string; username: string; name: string | null };

const b64url = (bytes: Uint8Array) => Buffer.from(bytes).toString("base64url");

export const authority = (tenantId: string) => `https://login.microsoftonline.com/${tenantId}`;
export const issuer = (tenantId: string) => `${authority(tenantId)}/v2.0`;

export function newFlow(): EntraFlow {
  const rnd = (n: number) => b64url(crypto.getRandomValues(new Uint8Array(n)));
  return { state: rnd(16), nonce: rnd(16), verifier: rnd(32) };
}

/** RFC 7636 S256 challenge. */
export async function challenge(verifier: string) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(verifier));
  return b64url(new Uint8Array(digest));
}

export async function authorizeUrl(s: EntraSettings, flow: EntraFlow, redirectUri: string) {
  const url = new URL(`${authority(s.tenantId)}/oauth2/v2.0/authorize`);
  url.searchParams.set("client_id", s.clientId);
  url.searchParams.set("response_type", "code");
  url.searchParams.set("response_mode", "query");
  url.searchParams.set("redirect_uri", redirectUri);
  url.searchParams.set("scope", ENTRA_SCOPES);
  url.searchParams.set("state", flow.state);
  url.searchParams.set("nonce", flow.nonce);
  url.searchParams.set("code_challenge", await challenge(flow.verifier));
  url.searchParams.set("code_challenge_method", "S256");
  return url;
}

export function tokenRequestBody(s: EntraSettings, code: string, verifier: string, redirectUri: string) {
  return new URLSearchParams({
    client_id: s.clientId,
    client_secret: s.clientSecret,
    grant_type: "authorization_code",
    code,
    redirect_uri: redirectUri,
    code_verifier: verifier,
    scope: ENTRA_SCOPES,
  });
}

const jwksCache = new Map<string, JWTVerifyGetKey>();
function tenantKeys(tenantId: string) {
  let jwks = jwksCache.get(tenantId);
  if (!jwks) {
    jwks = createRemoteJWKSet(new URL(`${authority(tenantId)}/discovery/v2.0/keys`));
    jwksCache.set(tenantId, jwks);
  }
  return jwks;
}

/**
 * Verifies the id_token: signature (tenant JWKS), issuer, audience, expiry, tenant and nonce.
 * Returns null on any mismatch. `keys` is injectable for tests.
 */
export async function verifyIdToken(
  idToken: string,
  s: Pick<EntraSettings, "tenantId" | "clientId">,
  nonce: string,
  keys: JWTVerifyGetKey = tenantKeys(s.tenantId),
): Promise<EntraUser | null> {
  try {
    const { payload } = await jwtVerify(idToken, keys, {
      issuer: issuer(s.tenantId),
      audience: s.clientId,
      algorithms: ["RS256"],
      clockTolerance: 60,
    });
    if (payload.tid !== s.tenantId || payload.nonce !== nonce || typeof payload.oid !== "string") return null;
    const username = (payload.preferred_username ?? payload.email ?? payload.oid) as string;
    return { oid: payload.oid, username, name: (payload.name as string | undefined) ?? null };
  } catch {
    return null;
  }
}

export function encodeFlow(flow: EntraFlow) {
  return Buffer.from(JSON.stringify(flow)).toString("base64url");
}

export function decodeFlow(value: string | undefined): EntraFlow | null {
  if (!value) return null;
  try {
    const f = JSON.parse(Buffer.from(value, "base64url").toString("utf8")) as Partial<EntraFlow>;
    return f.state && f.nonce && f.verifier ? { state: f.state, nonce: f.nonce, verifier: f.verifier } : null;
  } catch {
    return null;
  }
}
