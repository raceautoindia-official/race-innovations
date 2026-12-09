import db from "./db";

let flipbookColumnsEnsured = false;

// Protection settings on the `pdf` (flipbook) table. Auto-created so no
// manual migration is needed on any environment.
//   watermark            1 = stamp "Prepared for <client>" on every page
//   prepared_for         client name printed in the stamp
//   flatten              1 = non-editable: pages turned into pictures
//   watermarked_content  S3 key of the protected copy (stamped and/or
//                        flattened) served instead of the original
//   protect_status       "processing:<job id>" while a non-editable copy is
//                        being made in the background, "failed: <reason>"
//                        if that failed, otherwise NULL
export async function ensureFlipbookColumns() {
  if (flipbookColumnsEnsured) return;
  try {
    const [cols] = await db.query(`SHOW COLUMNS FROM pdf`);
    const existing = new Set(cols.map((c) => c.Field));

    if (!existing.has("watermark")) {
      await db.query(
        `ALTER TABLE pdf ADD COLUMN watermark TINYINT(1) NOT NULL DEFAULT 0`
      );
    }
    if (!existing.has("prepared_for")) {
      await db.query(`ALTER TABLE pdf ADD COLUMN prepared_for VARCHAR(255) NULL`);
    }
    if (!existing.has("watermarked_content")) {
      await db.query(
        `ALTER TABLE pdf ADD COLUMN watermarked_content VARCHAR(500) NULL`
      );
    }
    if (!existing.has("flatten")) {
      await db.query(`ALTER TABLE pdf ADD COLUMN flatten TINYINT(1) NOT NULL DEFAULT 0`);
    }
    if (!existing.has("protect_status")) {
      await db.query(`ALTER TABLE pdf ADD COLUMN protect_status VARCHAR(255) NULL`);
    }

    flipbookColumnsEnsured = true;
  } catch (err) {
    console.error("ensureFlipbookColumns failed:", err);
  }
}

// What the public flipbook API may reveal: never the password hash, and for
// a protected (watermarked or non-editable) flipbook never the original file,
// only the protected copy; while that copy is still being made, no file at
// all. The S3 bucket can't be listed, so an unpublished key can't be found.
export function toPublicFlipbook(row) {
  const { password, watermarked_content, protect_status, ...rest } = row;
  const watermark = Number(row.watermark) === 1;
  const flatten = Number(row.flatten) === 1;
  const isProtected = watermark || flatten;
  const status = String(protect_status || "");
  let protection = "none";
  if (status.startsWith("processing")) protection = "processing";
  else if (status.startsWith("failed")) protection = "failed";
  else if (isProtected) protection = watermarked_content ? "ready" : "failed";
  return {
    ...rest,
    // Whether downloading asks for a password (never the password itself).
    has_password: Boolean(password),
    watermark: watermark ? 1 : 0,
    flatten: flatten ? 1 : 0,
    // For the admin list: "none" | "processing" | "ready" | "failed".
    protection,
    content: isProtected ? watermarked_content || "" : row.content,
  };
}
