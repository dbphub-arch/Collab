import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import crypto from "crypto";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { sendEmail } from "@/lib/email";
import { rateLimit, clientIpFrom } from "@/lib/rateLimit";
import { jsonError } from "@/lib/api";

export const dynamic = "force-dynamic";

const schema = z.object({ target: z.string().min(3) });

export async function POST(req: NextRequest) {
  try {
    const ip = clientIpFrom(req.headers);
    const { allowed } = rateLimit(`otp-request:${ip}`, { limit: 5, windowMs: 10 * 60 * 1000 });
    if (!allowed) return NextResponse.json({ error: "Too many requests, try again later." }, { status: 429 });

    const { target } = schema.parse(await req.json());
    const { allowed: targetAllowed } = rateLimit(`otp-request-target:${target}`, {
      limit: 5,
      windowMs: 10 * 60 * 1000,
    });
    if (!targetAllowed) return NextResponse.json({ error: "Too many requests for this contact." }, { status: 429 });

    const code = String(crypto.randomInt(100000, 999999));
    const codeHash = await bcrypt.hash(code, 10);

    const challenge = await prisma.otpChallenge.create({
      data: {
        target,
        codeHash,
        expiresAt: new Date(Date.now() + 10 * 60 * 1000),
      },
    });

    const isEmail = target.includes("@");
    if (isEmail) {
      await sendEmail(target, "Your Preordrz verification code", `<p>Your code is <strong>${code}</strong>. It expires in 10 minutes.</p>`, `Your code is ${code}`);
    } else {
      // SMS provider not wired in V1 — log for local/dev testing.
      console.log(`[otp:sms:dev] to=${target} code=${code}`);
    }

    return NextResponse.json({ challengeId: challenge.id });
  } catch (err) {
    return jsonError(err);
  }
}
