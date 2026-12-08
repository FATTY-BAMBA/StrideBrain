import { createHmac } from "node:crypto";
import { isIP } from "node:net";
import { getIdentityPrismaClient } from "@/lib/server/identity-prisma";
import { PrismaSignInCounter } from "@/repositories/prisma/prisma-sign-in-counter";

/** Use only Vercel's overwritten source header; other hosts share an unknown-source bucket. */
export async function allowClientErrorReport(request: Request): Promise<boolean> {
  try {
    const secret = process.env.STRIDEBRAIN_AUTH_SECRET;
    if (!secret || Buffer.byteLength(secret) < 32) return false;
    const raw = process.env.VERCEL === "1" ? request.headers.get("x-vercel-forwarded-for") : null;
    const ip = raw?.trim() ?? "";
    const version = isIP(ip);
    const source =
      version === 6 ? new URL(`http://[${ip}]/`).hostname : version === 4 ? ip : "unknown";
    const key = (subject: string) =>
      createHmac("sha256", secret)
        .update(`stridebrain/error-report/counter/v1\0${subject}`)
        .digest("hex");
    const counter = new PrismaSignInCounter(getIdentityPrismaClient());
    if (
      !(await counter.consume(key(`source:${source}`), {
        shortSeconds: 600,
        shortMax: 30,
        dayMax: 4320,
      }))
    )
      return false;
    return await counter.consume(key("global"), {
      shortSeconds: 3600,
      shortMax: 500,
      dayMax: 12000,
    });
  } catch {
    // A failed limiter must never become unlimited provider traffic or emit sensitive logs.
    return false;
  }
}
