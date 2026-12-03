import { connection } from "next/server";
import { config } from "@/lib/config";

/** Liveness for the pipeline and the App Service health check. No secrets. */
export async function GET() {
  await connection();
  const c = config();
  return Response.json({
    status: "Healthy",
    version: c.version,
    environment: c.environment,
    githubApp: c.appConfigured ? "configured" : c.demo ? "demo" : "missing",
  });
}
