import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import crypto from "crypto";

const COOKIE_NAME = "ld_session";

function getSecret(): string {
  return (
    process.env.LEADDASK_SESSION_SECRET ||
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    "dev-only-change-me-in-production"
  );
}

function signToken(payloadB64: string): string {
  return crypto
    .createHmac("sha256", getSecret())
    .update(payloadB64)
    .digest("base64url");
}

export async function GET(request: Request) {
  const cookieHeader = request.headers.get("cookie") || "";
  const match = cookieHeader
    .split(";")
    .map((c) => c.trim())
    .find((c) => c.startsWith(`${COOKIE_NAME}=`));

  if (!match) {
    return NextResponse.json({ authenticated: false, user: null }, { status: 401 });
  }

  const rawToken = match.slice(COOKIE_NAME.length + 1);
  const [payloadB64, sig] = rawToken.split(".");
  if (!payloadB64 || !sig) {
    return NextResponse.json({ authenticated: false, user: null }, { status: 401 });
  }

  const expectedSig = signToken(payloadB64);
  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return NextResponse.json({ authenticated: false, user: null }, { status: 401 });
  }

  try {
    const parsed = JSON.parse(
      Buffer.from(payloadB64, "base64url").toString("utf8")
    ) as { id: string; name: string; email: string; role: string; exp: number };

    if (!parsed.exp || Date.now() > parsed.exp) {
      return NextResponse.json({ authenticated: false, user: null }, { status: 401 });
    }

    return NextResponse.json({
      authenticated: true,
      user: {
        id: parsed.id,
        name: parsed.name,
        email: parsed.email,
        role: parsed.role,
      },
    });
  } catch {
    return NextResponse.json({ authenticated: false, user: null }, { status: 401 });
  }
}

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      action?: "login" | "logout";
      email?: string;
      password?: string;
    };

    if (body.action === "logout") {
      const res = NextResponse.json({ ok: true });
      res.cookies.set(COOKIE_NAME, "", {
        httpOnly: true,
        sameSite: "lax",
        path: "/",
        maxAge: 0,
      });
      return res;
    }

    const email = (body.email || "").trim().toLowerCase();
    const password = (body.password || "").trim();
    if (!email || !password) {
      return NextResponse.json(
        { error: "Email and password are required." },
        { status: 400 }
      );
    }

    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || "";
    const serviceKey =
      process.env.SUPABASE_SERVICE_ROLE_KEY ||
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
      "";

    if (!supabaseUrl || !serviceKey) {
      console.error("LeadDesk auth missing env vars:", {
        hasUrl: Boolean(supabaseUrl),
        hasServiceRole: Boolean(process.env.SUPABASE_SERVICE_ROLE_KEY),
        hasAnonKey: Boolean(process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY),
      });
      return NextResponse.json(
        { error: "Server missing Supabase environment variables." },
        { status: 500 }
      );
    }

    const supabase = createClient(supabaseUrl, serviceKey, {
      auth: { persistSession: false },
    });

    const { data: crms, error } = await supabase
      .from("crms")
      .select("id, name, email, password, role")
      .ilike("email", email)
      .limit(1);

    if (error) {
      console.error("LeadDesk auth Supabase error:", error.message);
      return NextResponse.json(
        { error: `Supabase error: ${error.message}` },
        { status: 500 }
      );
    }

    const member = crms?.[0];
    if (!member || (member.password || "").trim() !== password) {
      return NextResponse.json(
        { error: "Invalid email or password. Please try again." },
        { status: 401 }
      );
    }

    const payload = {
      id: member.id,
      name: member.name,
      email: member.email,
      role: member.role,
      exp: Date.now() + 1000 * 60 * 60 * 12, // 12 hours
    };
    const payloadB64 = Buffer.from(JSON.stringify(payload)).toString("base64url");
    const token = `${payloadB64}.${signToken(payloadB64)}`;

    const safeUser = {
      id: member.id,
      name: member.name,
      email: member.email,
      role: member.role,
    };

    const res = NextResponse.json({ user: safeUser });
    res.cookies.set(COOKIE_NAME, token, {
      httpOnly: true,
      sameSite: "lax",
      secure: request.url.startsWith("https://"),
      path: "/",
      maxAge: 60 * 60 * 12,
    });
    return res;
  } catch (err) {
    console.error("LeadDesk auth unexpected error:", err);
    return NextResponse.json(
      { error: "Invalid request payload." },
      { status: 400 }
    );
  }
}