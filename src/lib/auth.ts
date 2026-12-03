import "server-only";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { config } from "@/lib/config";
import { readSession, SESSION_COOKIE, type SessionUser } from "@/lib/session";

export const DEMO_USER: SessionUser = {
  login: "sebaz07",
  name: "Sebastian (demo)",
  avatarUrl: "https://avatars.githubusercontent.com/u/105817676?v=4",
};

/** Data Access Layer entry point: every page awaits this before reading data. */
export async function requireUser(): Promise<SessionUser> {
  // Always per request: settings and data come from the runtime environment.
  await connection();
  const c = config();
  if (c.demo) return DEMO_USER;
  // Local only (`next dev`): browse real data before OAuth is set up. Ignored in builds.
  if (process.env.NODE_ENV === "development" && process.env.PORTAL_DEV_LOGIN) {
    return { login: process.env.PORTAL_DEV_LOGIN, name: null, avatarUrl: "" };
  }
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  const user = await readSession(token, c.sessionSecret);
  if (!user) redirect("/login");
  return user;
}
