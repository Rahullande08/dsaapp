import crypto from "crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { sendEmail } from "@/lib/email";
import { checkRateLimit } from "@/lib/rate-limit";
import { siteConfig } from "@/config/site";

const MagicLinkRequestSchema = z.object({
  email: z.string().email(),
});

export async function POST(req: Request) {
  try {
    const ip = req.headers.get("x-forwarded-for") || "local";
    const rl = checkRateLimit(`magic-link:${ip}`, 10, 60_000);
    if (!rl.allowed) {
      return NextResponse.json(
        { error: "Too many sign-in attempts. Please wait a minute." },
        { status: 429 }
      );
    }

    const body = await req.json();
    const parsed = MagicLinkRequestSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Please enter a valid email address." },
        { status: 400 }
      );
    }

    const email = parsed.data.email.trim().toLowerCase();
    const rawToken = crypto.randomBytes(24).toString("hex");
    const hashed = crypto.createHash("sha256").update(rawToken).digest("hex");
    const expires = new Date(Date.now() + 15 * 60 * 1000);

    await prisma.verificationToken.create({
      data: {
        identifier: email,
        token: hashed,
        expires,
      },
    });

    const baseUrl =
      process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";
    const verifyUrl = `${baseUrl}/auth/signin?email=${encodeURIComponent(
      email
    )}&token=${encodeURIComponent(rawToken)}`;

    await sendEmail({
      to: email,
      subject: `Sign in to ${siteConfig.name}`,
      text: `Click this link to sign in to ${siteConfig.name} (expires in 15 minutes):\n\n${verifyUrl}`,
    });

    const isDevFallback =
      !process.env.SMTP_HOST &&
      (process.env.NODE_ENV !== "production" ||
        baseUrl.includes("localhost") ||
        baseUrl.includes("127.0.0.1"));
    return NextResponse.json({
      ok: true,
      ...(isDevFallback ? { devVerifyUrl: verifyUrl } : {}),
    });
  } catch {
    return NextResponse.json(
      { error: "Could not send magic link. Ensure the database is connected." },
      { status: 500 }
    );
  }
}

