import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

const VERIFY_URL = "https://challenges.cloudflare.com/turnstile/v0/siteverify";

export async function POST(req: Request) {
  const secret = process.env.TURNSTILE_SECRET_KEY;
  const email = process.env.CONTACT_EMAIL;
  const phone = process.env.CONTACT_PHONE;
  if (!secret || (!email && !phone)) {
    return NextResponse.json({ error: "unavailable" }, { status: 503 });
  }

  let token: unknown;
  try {
    ({ token } = await req.json());
  } catch {
    return NextResponse.json({ error: "forbidden" }, { status: 403 });
  }
  if (typeof token !== "string" || !token || token.length > 2048) {
    return NextResponse.json({ error: "forbidden" }, { status: 403 });
  }

  try {
    const res = await fetch(VERIFY_URL, {
      method: "POST",
      body: new URLSearchParams({ secret, response: token }),
      cache: "no-store",
    });
    const data = (await res.json()) as { success?: boolean };
    if (!data.success) return NextResponse.json({ error: "forbidden" }, { status: 403 });
  } catch {
    return NextResponse.json({ error: "unavailable" }, { status: 503 });
  }

  return NextResponse.json(
    { email: email ?? null, phone: phone ?? null },
    { headers: { "Cache-Control": "no-store" } }
  );
}
