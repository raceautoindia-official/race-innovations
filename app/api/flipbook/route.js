// import { NextResponse } from "next/server";
// import db from "@/lib/db";
// import fs from "fs";
// import path from "path";
// import { v4 as uuidv4 } from "uuid";
// import { s3Client } from "@/lib/s3Client";
// import { PutObjectCommand } from "@aws-sdk/client-s3";
// import bcrypt from "bcryptjs"; 

// function generateSlug(title) {
//   return title
//     .toLowerCase()
//     .trim()
//     .replace(/[^a-z0-9\s-]/g, "")
//     .replace(/\s+/g, "-") 
//     .replace(/-+/g, "-");
// }
// function hashPassword(password) {
//   const saltRounds = 10; 
//   return bcrypt.hashSync(password, saltRounds); 
// }

// // GET
// export async function GET() {
//   try {
//     const [rows] = await db.query("SELECT * FROM pdf");
//     return NextResponse.json(rows, { status: 200 });
//   } catch (error) {
//     console.error("Error fetching PDFs:", error);
//     return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
//   }
// }

// // POST
// export async function POST(req) {
//   try {
//     const formData = await req.formData();
//     const file = formData.get("pdf");
//     const title = formData.get("title");
//     const password = formData.get("password"); 
//     const page_format = formData.get("page_format"); 
//     if (!file || typeof file === "string") {
//       return NextResponse.json({ error: "No file uploaded" }, { status: 400 });
//     }
//     const hashedPassword = password ? hashPassword(password) : null;

//     const buffer = Buffer.from(await file.arrayBuffer());
//     const originalName = file.name;
//     const fileExtension = path.extname(originalName);
//     const uuidName = `${uuidv4()}${fileExtension}`;
//     const titleSlug = generateSlug(title);

//     const bucketName = process.env.AWS_S3_BUCKET_NAME;
//     const s3Key = `uploads/pdfs/${uuidName}`; 

//     const uploadParams = {
//       Bucket: bucketName,
//       Key: s3Key,
//       Body: buffer,
//       ContentType: file.type,
//     };

//     await s3Client.send(new PutObjectCommand(uploadParams));

//     const [result] = await db.query(
//       "INSERT INTO pdf (content, title, title_slug, password,page_format) VALUES (?, ?, ?,?, ?)", 
//       [s3Key, title, titleSlug, hashedPassword , page_format] 
//     );

//     return NextResponse.json(
//       {
//         message: "PDF uploaded successfully!",
//       },
//       { status: 201 }
//     );
//   } catch (error) {
//     console.error("Upload error:", error);
//     return NextResponse.json(
//       { error: "Internal Server Error", details: error.message },
//       { status: 500 }
//     );
//   }
// }

// // PUT


// export async function PUT(req) {
//   try {
//     const formData = await req.formData();
//     const id = formData.get("id");
//     const file = formData.get("pdf");
//     const title = formData.get("title");
//     const password = formData.get("password");
//     const page_format = formData.get("page_format");
//     console.log(page_format);
    

//     if (!id) return NextResponse.json({ error: "Missing ID" }, { status: 400 });
//     if (!title) return NextResponse.json({ error: "Missing title" }, { status: 400 });

//     const titleSlug = generateSlug(title);
//     let hashedPassword = password ? await bcrypt.hash(password, 10) : null;
//     let newFilename = null;

//     // Handle file upload if a new file is provided
//     if (file && typeof file !== "string") {
//       const buffer = Buffer.from(await file.arrayBuffer());
//       const originalName = file.name;
//       const fileExtension = path.extname(originalName);
//       const uuidName = `${uuidv4()}${fileExtension}`;
//       newFilename = `uploads/pdfs/${uuidName}`; // Same format as POST

//       const uploadParams = {
//         Bucket: process.env.AWS_S3_BUCKET_NAME,
//         Key: newFilename,
//         Body: buffer,
//         ContentType: file.type,
//       };

//       await s3Client.send(new PutObjectCommand(uploadParams));
//     }

//     // Build dynamic SQL query
//     let updateQuery = "UPDATE pdf SET title = ?, title_slug = ?";
//     const updateParams = [title, titleSlug];

//     if (newFilename) {
//       updateQuery += ", content = ?";
//       updateParams.push(newFilename);
//     }

//     if (hashedPassword) {
//       updateQuery += ", password = ?";
//       updateParams.push(hashedPassword);
//     }

//     if (page_format) {
//       updateQuery += ", page_format = ?";
//       updateParams.push(page_format);
//     }

//     updateQuery += " WHERE id = ?";
//     updateParams.push(id);

//     await db.query(updateQuery, updateParams);

//     return NextResponse.json(
//       {
//         message: "PDF updated successfully!",
//         content: newFilename,
//         title,
//         title_slug: titleSlug,
//       },
//       { status: 200 }
//     );
//   } catch (error) {
//     console.error("PUT Error:", error);
//     return NextResponse.json({ error: "Internal Server Error", details: error.message }, { status: 500 });
//   }
// }




// // DELETE
// export async function DELETE(req) {
//   const { searchParams } = new URL(req.url);
//   const filename = searchParams.get("filename");

//   if (!filename) {
//     return NextResponse.json({ error: "Filename is required" }, { status: 400 });
//   }

//   try {
//     const [rows] = await db.query("SELECT * FROM pdf WHERE content = ?", [filename]);
//     if (rows.length === 0) {
//       return NextResponse.json({ error: "PDF not found in DB" }, { status: 404 });
//     }

//     const filePath = path.join(process.cwd(), "public", "pdf", filename);
//     if (fs.existsSync(filePath)) {
//       fs.unlinkSync(filePath);
//     }

//     await db.query("DELETE FROM pdf WHERE content = ?", [filename]);

//     return NextResponse.json({ message: "PDF deleted successfully!" }, { status: 200 });
//   } catch (error) {
//     console.error("Delete error:", error);
//     return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
//   }
// }

export const runtime = "nodejs";

import { NextResponse, after } from "next/server";
import db from "../../../lib/db";
import { v4 as uuidv4 } from "uuid";
import { s3Client } from "../../../lib/s3Client";
import { GetObjectCommand, PutObjectCommand } from "@aws-sdk/client-s3";
import bcrypt from "bcryptjs";
import libre from "libreoffice-convert";
import path from "path";
import { watermarkPdf } from "../../../lib/pdf-watermark";
import { flattenPdf } from "../../../lib/pdf-flatten";
import {
  ensureFlipbookColumns,
  toPublicFlipbook,
} from "../../../lib/flipbook-service";

// Helpers
function generateSlug(title) {
  return title
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, "")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-");
}

// A flipbook's address must be unique: re-uploading a report with the same
// title used to create a second flipbook at the same address, and the page
// and its download password could then come from different uploads.
async function uniqueSlug(base, excludeId = null) {
  const root = base || "flipbook";
  const [rows] = await db.query(
    "SELECT id, title_slug FROM pdf WHERE title_slug = ? OR title_slug LIKE ?",
    [root, `${root}-%`]
  );
  const taken = new Set(
    rows.filter((r) => String(r.id) !== String(excludeId)).map((r) => r.title_slug)
  );
  if (!taken.has(root)) return root;
  for (let n = 2; ; n++) if (!taken.has(`${root}-${n}`)) return `${root}-${n}`;
}

// Saved without surrounding spaces, which are easy to type by accident.
const hashPassword = (value) => {
  const pw = String(value || "").trim();
  return pw ? bcrypt.hashSync(pw, 10) : null;
};

async function readS3Object(key) {
  const res = await s3Client.send(
    new GetObjectCommand({ Bucket: process.env.AWS_S3_BUCKET_NAME, Key: key })
  );
  return res.Body.transformToByteArray();
}

async function uploadWatermarkedCopy(stampedBytes) {
  const key = `uploads/pdfs/${uuidv4()}.pdf`;
  await s3Client.send(
    new PutObjectCommand({
      Bucket: process.env.AWS_S3_BUCKET_NAME,
      Key: key,
      Body: Buffer.from(stampedBytes),
      ContentType: "application/pdf",
    })
  );
  return key;
}

function watermarkFailed(err) {
  return NextResponse.json(
    { error: `Couldn't add the watermark to this PDF: ${err.message}` },
    { status: 400 }
  );
}

// Non-editable copies take a while (about a second per 6 pages), so they're
// made after the response is sent. The row's protect_status holds this job's
// token; the result is only saved if it still does, so a newer edit that
// started another job wins. Until then the public API serves no file (or the
// previous protected copy), never the editable original.
function scheduleNonEditableCopy(id, source, { watermark, preparedFor, token }) {
  after(async () => {
    try {
      let bytes = source;
      if (watermark) bytes = await watermarkPdf(bytes, preparedFor);
      bytes = await flattenPdf(bytes);
      const key = await uploadWatermarkedCopy(bytes);
      await db.query(
        `UPDATE pdf SET watermarked_content = ?, protect_status = NULL
         WHERE id = ? AND protect_status = ?`,
        [key, id, token]
      );
    } catch (err) {
      console.error(`Non-editable copy failed for flipbook ${id}:`, err);
      await db
        .query(`UPDATE pdf SET protect_status = ? WHERE id = ? AND protect_status = ?`, [
          `failed: ${String(err?.message || err).slice(0, 200)}`,
          id,
          token,
        ])
        .catch(() => {});
    }
  });
}

const newJobToken = () => `processing:${uuidv4()}`;

export const config = { api: { bodyParser: false } };

// ── GET ────────────────────────────────────────────────────────────────────────
export async function GET() {
  try {
    const [rows] = await db.query("SELECT * FROM pdf");
    return NextResponse.json(rows.map(toPublicFlipbook), { status: 200 });
  } catch (error) {
    console.error("Error fetching PDFs:", error);
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
  }
}

// ── POST ───────────────────────────────────────────────────────────────────────
export async function POST(req) {
  try {
    const formData = await req.formData();
    const file = formData.get("pdf");
    const title = formData.get("title");
    const password = formData.get("password");
    const page_format = formData.get("page_format");
    const watermark = formData.get("watermark") === "1";
    const preparedFor = String(formData.get("prepared_for") || "").trim();
    const flatten = formData.get("flatten") === "1";

    if (!file || typeof file === "string") {
      return NextResponse.json({ error: "No file uploaded" }, { status: 400 });
    }

    // Read buffer & detect extension
    let buffer = Buffer.from(await file.arrayBuffer());
    let ext = path.extname(file.name).toLowerCase();
    let mime = file.type;

    // If PPT/PPTX/PPS/PPSX → convert to PDF
    if ([".ppt", ".pptx", ".pps", ".ppsx"].includes(ext)) {
      buffer = await new Promise((resolve, reject) => {
        libre.convert(buffer, ".pdf", undefined, (err, done) => {
          if (err) return reject(err);
          resolve(done);
        });
      });
      ext = ".pdf";
      mime = "application/pdf";
    }

    // Stamp before uploading anything, so a PDF that can't be stamped
    // (e.g. an encrypted one) doesn't leave an orphaned upload behind.
    // For a non-editable copy this only checks it can be stamped; the copy
    // itself (stamp + pictures) is made in the background below.
    let stamped = null;
    if (watermark) {
      try {
        stamped = await watermarkPdf(buffer, preparedFor);
      } catch (err) {
        return watermarkFailed(err);
      }
    }
    if (flatten) stamped = null;
    const jobToken = flatten ? newJobToken() : null;

    // Prepare S3 key
    const uuidName = `${uuidv4()}${ext}`;
    const s3Key = `uploads/pdfs/${uuidName}`;

    // Upload to S3
    await s3Client.send(
      new PutObjectCommand({
        Bucket: process.env.AWS_S3_BUCKET_NAME,
        Key: s3Key,
        Body: buffer,
        ContentType: mime,
      })
    );
    const watermarkedKey = stamped ? await uploadWatermarkedCopy(stamped) : null;

    // Insert DB record
    await ensureFlipbookColumns();
    const slug = await uniqueSlug(generateSlug(title));
    const hashed = hashPassword(password);
    const [result] = await db.query(
      `INSERT INTO pdf (content, title, title_slug, password, page_format,
                        watermark, prepared_for, watermarked_content,
                        flatten, protect_status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        s3Key,
        title,
        slug,
        hashed,
        page_format,
        watermark ? 1 : 0,
        preparedFor || null,
        watermarkedKey,
        flatten ? 1 : 0,
        jobToken,
      ]
    );

    if (flatten) {
      scheduleNonEditableCopy(result.insertId, buffer, {
        watermark,
        preparedFor,
        token: jobToken,
      });
      return NextResponse.json(
        {
          message:
            "File uploaded. The non-editable copy is being made and will be live in a minute or two.",
          processing: true,
        },
        { status: 201 }
      );
    }

    return NextResponse.json({ message: "File uploaded!" }, { status: 201 });
  } catch (error) {
    console.error("POST Error:", error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

// ── PUT ────────────────────────────────────────────────────────────────────────
export async function PUT(req) {
  try {
    const formData = await req.formData();
    const id = formData.get("id");
    const file = formData.get("pdf");
    const title = formData.get("title");
    const password = formData.get("password");
    const page_format = formData.get("page_format");

    if (!id || !title) {
      return NextResponse.json({ error: "Missing id or title" }, { status: 400 });
    }

    await ensureFlipbookColumns();
    const [[existing]] = await db.query(
      `SELECT content, title_slug, watermark, prepared_for, watermarked_content, flatten, protect_status
       FROM pdf WHERE id = ?`,
      [id]
    );
    if (!existing) {
      return NextResponse.json({ error: "Flipbook not found" }, { status: 404 });
    }

    // Fields not sent (e.g. by an older admin page) keep their saved values.
    const watermarkField = formData.get("watermark");
    const watermark =
      watermarkField === null
        ? Number(existing.watermark) === 1
        : watermarkField === "1";
    const preparedForField = formData.get("prepared_for");
    const preparedFor =
      preparedForField === null
        ? existing.prepared_for || ""
        : String(preparedForField).trim();
    const flattenField = formData.get("flatten");
    const flatten =
      flattenField === null ? Number(existing.flatten) === 1 : flattenField === "1";

    // Keep the address unless the title changed (links keep working).
    const baseSlug = generateSlug(title);
    const slug =
      baseSlug === existing.title_slug ? existing.title_slug : await uniqueSlug(baseSlug, id);
    const updates = [];
    const params = [title, slug];

    // Read the new file if provided (uploaded after stamping, below)
    let buffer = null;
    let ext = "";
    let mime = "";
    if (file && typeof file !== "string") {
      buffer = Buffer.from(await file.arrayBuffer());
      ext = path.extname(file.name).toLowerCase();
      mime = file.type;

      if ([".ppt", ".pptx", ".pps", ".ppsx"].includes(ext)) {
        buffer = await new Promise((resolve, reject) => {
          libre.convert(buffer, ".pdf", undefined, (err, done) => {
            if (err) return reject(err);
            resolve(done);
          });
        });
        ext = ".pdf";
        mime = "application/pdf";
      }
    }

    // Rebuild the protected copy when the file, the client name or either
    // setting changed (or the last attempt failed).
    const wantsCopy = watermark || flatten;
    const copyOutdated =
      buffer ||
      Number(existing.watermark) !== (watermark ? 1 : 0) ||
      Number(existing.flatten) !== (flatten ? 1 : 0) ||
      !existing.watermarked_content ||
      String(existing.protect_status || "").startsWith("failed") ||
      (watermark && (existing.prepared_for || "") !== preparedFor);
    let stamped = null;
    let copySource = null;
    if (wantsCopy && copyOutdated) {
      copySource = buffer || (await readS3Object(existing.content));
      // Stamp now even for a non-editable copy: it fails fast on a PDF that
      // can't be stamped. The pictures are made in the background.
      if (watermark) {
        try {
          stamped = await watermarkPdf(copySource, preparedFor);
        } catch (err) {
          return watermarkFailed(err);
        }
      }
    }
    const jobToken = flatten && wantsCopy && copyOutdated ? newJobToken() : null;
    if (jobToken) stamped = null;

    if (buffer) {
      const uuidName = `${uuidv4()}${ext}`;
      const s3Key = `uploads/pdfs/${uuidName}`;

      await s3Client.send(
        new PutObjectCommand({
          Bucket: process.env.AWS_S3_BUCKET_NAME,
          Key: s3Key,
          Body: buffer,
          ContentType: mime,
        })
      );

      updates.push("content = ?");
      params.push(s3Key);
    }

    // Protected copy. A non-editable one is made in the background; the
    // previous protected copy (if any) stays live until it's ready.
    if (jobToken) {
      updates.push("protect_status = ?");
      params.push(jobToken);
    } else if (stamped) {
      updates.push("watermarked_content = ?", "protect_status = NULL");
      params.push(await uploadWatermarkedCopy(stamped));
    } else if (!wantsCopy) {
      updates.push("watermarked_content = NULL", "protect_status = NULL");
    }
    updates.push("watermark = ?", "prepared_for = ?", "flatten = ?");
    params.push(watermark ? 1 : 0, preparedFor || null, flatten ? 1 : 0);

    // Handle password change
    if (String(password || "").trim()) {
      const hashed = hashPassword(password);
      updates.push("password = ?");
      params.push(hashed);
    }

    // Handle page_format
    if (page_format) {
      updates.push("page_format = ?");
      params.push(page_format);
    }

    // Build & run UPDATE
    const updateSql = `
      UPDATE pdf
      SET title = ?, title_slug = ?
      ${updates.length ? ", " + updates.join(", ") : ""}
      WHERE id = ?`;
    params.push(id);

    await db.query(updateSql, params);

    if (jobToken) {
      scheduleNonEditableCopy(id, copySource, { watermark, preparedFor, token: jobToken });
      return NextResponse.json(
        {
          message:
            "Saved. The non-editable copy is being made and will be live in a minute or two.",
          processing: true,
        },
        { status: 200 }
      );
    }

    return NextResponse.json({ message: "File updated!" }, { status: 200 });
  } catch (error) {
    console.error("PUT Error:", error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

// ── DELETE ─────────────────────────────────────────────────────────────────────
export async function DELETE(req) {
  try {
    const { searchParams } = new URL(req.url);
    const id = searchParams.get("id");
    const filename = searchParams.get("filename");
    if (!id && !filename) {
      return NextResponse.json({ error: "id or filename required" }, { status: 400 });
    }

    // By id: the public list shows the stamped copy's key, not the
    // original's, for watermarked flipbooks.
    if (id) {
      await db.query("DELETE FROM pdf WHERE id = ?", [id]);
    } else {
      await db.query("DELETE FROM pdf WHERE content = ?", [filename]);
    }

    return NextResponse.json({ message: "Deleted!" }, { status: 200 });
  } catch (error) {
    console.error("DELETE Error:", error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
