import { jwtVerify, SignJWT } from "jose";

/* Shared by proxy.ts and server code. Holds no GitHub token, only who you are. */

export const SESSION_COOKIE = "portal_session";
export const STATE_COOKIE = "portal_oauth_state";
export const SESSION_HOURS = 8;

export type SessionUser = { login: string; name: string | null; avatarUrl: string };

function key(secret: string) {
  if (secret.length < 32) throw new Error("SESSION_SECRET debe tener al menos 32 caracteres.");
  return new TextEncoder().encode(secret);
}

export async function signSession(user: SessionUser, secret: string) {
  return new SignJWT({ name: user.name, avatarUrl: user.avatarUrl })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(user.login)
    .setIssuedAt()
    .setExpirationTime(`${SESSION_HOURS}h`)
    .sign(key(secret));
}

export async function readSession(token: string | undefined, secret: string): Promise<SessionUser | null> {
  if (!token || secret.length < 32) return null;
  try {
    const { payload } = await jwtVerify(token, key(secret), { algorithms: ["HS256"] });
    if (!payload.sub) return null;
    return {
      login: payload.sub,
      name: (payload.name as string | null) ?? null,
      avatarUrl: (payload.avatarUrl as string) ?? "",
    };
  } catch {
    return null;
  }
}
