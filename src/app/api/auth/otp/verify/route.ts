import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { rateLimit, clientIpFrom } from "@/lib/rateLimit";
import { jsonError, ApiError } from "@/lib/api";

export const dynamic = "force-dynamic";

const schema = z.object({ challengeId: z.string(), code: z.string().length(6) });

export async function POST(req: NextRequest) {
  try {
    const ip = clientIpFrom(req.headers);
    const { allowed } = rateLimit(`otp-verify:${ip}`, { limit: 10, windowMs: 10 * 60 * 1000 });
    if (!allowed) return NextResponse.json({ error: "Too many attempts, try again later." }, { status: 429 });

    const { challengeId, code } = schema.parse(await req.json());
    const challenge = await prisma.otpChallenge.findUnique({ where: { id: challengeId } });
    if (!challenge) throw new ApiError(400, "Invalid or expired code");
    if (challenge.consumed) throw new ApiError(400, "This code was already used");
    if (challenge.expiresAt < new Date()) throw new ApiError(400, "Code expired, request a new one");
    if (challenge.attempts >= 5) throw new ApiError(429, "Too many attempts on this code");

    const valid = await bcrypt.compare(code, challenge.codeHash);
    if (!valid) {
      await prisma.otpChallenge.update({ where: { id: challengeId }, data: { attempts: { increment: 1 } } });
      throw new ApiError(400, "Incorrect code");
    }

    await prisma.otpChallenge.update({ where: { id: challengeId }, data: { consumed: true } });

    return NextResponse.json({ verified: true, target: challenge.target, challengeId });
  } catch (err) {
    return jsonError(err);
  }
}
