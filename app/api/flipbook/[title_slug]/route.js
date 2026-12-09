import { NextResponse } from "next/server";
import db from "../../../../lib/db";
import { toPublicFlipbook } from "../../../../lib/flipbook-service";




// GET
export async function GET(req) {
  try { 
    const {pathname} = new URL(req.url);
    const title_slug = pathname.split("/").pop();
    // Newest first: a few addresses are shared by re-uploads, and the reader
    // (and the download password check) use the first, i.e. newest, one.
    const [rows] = await db.query(
      "SELECT * FROM pdf WHERE title_slug = ? ORDER BY id DESC",
      [title_slug]
    );

    return NextResponse.json(rows.map(toPublicFlipbook), { status: 200 });
  } catch (error) {
    console.error("Error fetching PDFs:", error);
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
  }
}