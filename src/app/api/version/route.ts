import { connection } from "next/server";
import { readBuildInfo } from "@/lib/build-info";

export async function GET() {
  await connection();
  return Response.json(readBuildInfo());
}
