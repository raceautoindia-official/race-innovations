import crypto from "crypto";
import bcrypt from "bcryptjs";
import { NextResponse } from "next/server";
import db from "../../../../lib/db";

export const runtime = "nodejs";

// Checks the download password of one flipbook.
//
// - Looks the flipbook up by id (what the reader is showing), falling back to
//   the newest flipbook with that address: a few addresses are shared by
//   re-uploads, and the reader shows the newest.
// - Downloads always need a password: a flipbook without one can't be
//   downloaded (the reader hides its Download button).
// - Accepts the password as typed or without surrounding spaces.
// - Older rows that stored the password as plain text are still accepted,
//   and are upgraded to a bcrypt hash on the first correct entry.
// - Passwords are never logged.

// Brute-force guard: per client IP and flipbook, in memory.
const WINDOW_MS = 10 * 60_000;
const MAX_FAILURES = 10;
const failures = new Map();

function clientKey(req, id) {
  const ip =
    req.headers.get("x-forwarded-for")?.split(",")[0].trim() ||
    req.headers.get("x-real-ip") ||
    "unknown";
  return `${ip}|${id}`;
}

function tooManyFailures(key) {
  const entry = failures.get(key);
  if (!entry) return false;
  if (Date.now() > entry.reset) {
    failures.delete(key);
    return false;
  }
  return entry.count >= MAX_FAILURES;
}

function recordFailure(key) {
  const now = Date.now();
  const entry = failures.get(key);
  if (!entry || now > entry.reset) failures.set(key, { count: 1, reset: now + WINDOW_MS });
  else entry.count += 1;
  if (failures.size > 5000) {
    for (const [k, v] of failures) if (now > v.reset) failures.delete(k);
  }
}

const isBcryptHash = (value) => /^\$2[aby]\$\d{2}\$/.test(value);

function plainEquals(a, b) {
  const x = Buffer.from(String(a));
  const y = Buffer.from(String(b));
  return x.length === y.length && crypto.timingSafeEqual(x, y);
}

export async function POST(req) {
  try {
    const body = await req.json().catch(() => ({}));
    const id = body.id ? Number(body.id) : null;
    const titleSlug = String(body.title_slug || "").trim();
    const password = typeof body.password === "string" ? body.password : "";

    if (!id && !titleSlug) {
      return NextResponse.json({ error: "Flipbook not specified" }, { status: 400 });
    }

    const [rows] = id
      ? await db.query("SELECT id, password FROM pdf WHERE id = ? LIMIT 1", [id])
      : await db.query(
          "SELECT id, password FROM pdf WHERE title_slug = ? ORDER BY id DESC LIMIT 1",
          [titleSlug]
        );
    const row = rows?.[0];
    if (!row) {
      return NextResponse.json({ error: "Flipbook not found" }, { status: 404 });
    }

    const stored = row.password ? String(row.password) : "";
    if (!stored) {
      return NextResponse.json(
        { error: "Downloading isn't enabled for this report." },
        { status: 403 }
      );
    }

    const key = clientKey(req, row.id);
    if (tooManyFailures(key)) {
      return NextResponse.json(
        { error: "Too many attempts. Please wait a few minutes and try again." },
        { status: 429 }
      );
    }

    const candidates = [...new Set([password, password.trim()])].filter(Boolean);
    let ok = false;
    if (isBcryptHash(stored)) {
      for (const candidate of candidates) {
        if (await bcrypt.compare(candidate, stored)) {
          ok = true;
          break;
        }
      }
    } else {
      // Legacy plain-text password: compare, then store it hashed.
      const match = candidates.find((c) => plainEquals(c, stored) || plainEquals(c, stored.trim()));
      if (match) {
        ok = true;
        await db
          .query("UPDATE pdf SET password = ? WHERE id = ?", [bcrypt.hashSync(stored.trim(), 10), row.id])
          .catch((err) => console.error("Password upgrade failed for flipbook", row.id, err?.message));
      }
    }

    if (!ok) {
      recordFailure(key);
      return NextResponse.json({ error: "Invalid password" }, { status: 401 });
    }
    failures.delete(key);
    return NextResponse.json({ message: "Password verified successfully!" }, { status: 201 });
  } catch (error) {
    console.error("verify-password failed:", error?.message || error);
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
  }
}
