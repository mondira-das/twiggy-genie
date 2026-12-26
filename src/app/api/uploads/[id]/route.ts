import fs from "node:fs";
import path from "node:path";
import { NextResponse } from "next/server";
import { getDb, getUploadsDir } from "@/db";

export async function GET(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const db = getDb();
  const row = db
    .prepare("SELECT file_name, mime_type FROM review_media WHERE id = ?")
    .get(id) as { file_name: string; mime_type: string } | undefined;

  if (!row) {
    return NextResponse.json({ error: "Media not found" }, { status: 404 });
  }

  const filePath = path.join(getUploadsDir(), path.basename(row.file_name));
  if (!fs.existsSync(filePath)) {
    return NextResponse.json({ error: "File missing" }, { status: 404 });
  }

  const data = fs.readFileSync(filePath);
  return new NextResponse(data, {
    headers: {
      "Content-Type": row.mime_type,
      "X-Content-Type-Options": "nosniff",
      "Cache-Control": "public, max-age=86400",
    },
  });
}
