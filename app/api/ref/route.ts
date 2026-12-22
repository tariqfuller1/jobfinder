import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { PROMO_CODE, REFERRER_HOST, SOURCE_COOKIE } from "@/lib/promo/attribution";
import { getClientIp, rateLimit } from "@/lib/rate-limit";

const schema = z.object({
  code: z.string().regex(PROMO_CODE).optional(),
  referrer: z.string().regex(REFERRER_HOST).optional(),
});

/** Remembers how a visitor arrived, and counts one click per visitor per promo post. */
export async function POST(request: Request) {
  if (!rateLimit(`ref:${getClientIp(request)}`, 20, 60 * 60 * 1000)) return new NextResponse(null, { status: 429 });
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return new NextResponse(null, { status: 400 });

  const jar = await cookies();
  const current = jar.get(SOURCE_COOKIE)?.value;
  let source: string | undefined;

  const { code, referrer } = parsed.data;
  if (code && code !== current) {
    const { count } = await prisma.promoPost.updateMany({ where: { code }, data: { clicks: { increment: 1 } } });
    if (count) source = code;
  } else if (!code && referrer && !current) {
    source = referrer;
  }

  if (source) {
    jar.set(SOURCE_COOKIE, source, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 30 * 24 * 60 * 60,
    });
  }
  return new NextResponse(null, { status: 204 });
}
