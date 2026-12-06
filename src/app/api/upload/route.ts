import { NextRequest, NextResponse } from "next/server";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import crypto from "node:crypto";
import { getUploadDir } from "@/lib/uploads";

const UPLOAD_DIR = getUploadDir();

const MIME_TO_EXT: Record<string, string> = {
  "image/png": "png",
  "image/jpeg": "jpg",
  "image/jpg": "jpg",
  "image/webp": "webp",
  "image/gif": "gif",
  "image/svg+xml": "svg",
};

const MAX_BYTES = 10 * 1024 * 1024; // 10 MB

export async function POST(request: NextRequest) {
  try {
    const formData = await request.formData();
    const file = formData.get("file");

    if (!file || !(file instanceof File)) {
      return NextResponse.json(
        { error: "No image file provided." },
        { status: 400 }
      );
    }

    if (file.size > MAX_BYTES) {
      return NextResponse.json(
        { error: "File exceeds 10 MB limit." },
        { status: 400 }
      );
    }

    const extFromMime = MIME_TO_EXT[file.type.toLowerCase()];
    const rawExt = path.extname(file.name || "").replace(".", "").toLowerCase();
    const ext =
      extFromMime ||
      (["png", "jpg", "jpeg", "webp", "gif", "svg"].includes(rawExt)
        ? rawExt === "jpeg"
          ? "jpg"
          : rawExt
        : null);

    if (!ext) {
      return NextResponse.json(
        { error: "Unsupported image type. Use PNG, JPG, WebP, GIF, or SVG." },
        { status: 400 }
      );
    }

    await mkdir(UPLOAD_DIR, { recursive: true });

    const filename = `${Date.now()}_${crypto.randomUUID().slice(0, 8)}.${ext}`;
    const fullPath = path.join(UPLOAD_DIR, filename);

    const bytes = await file.arrayBuffer();
    await writeFile(fullPath, Buffer.from(bytes));

    return NextResponse.json({
      url: `/uploads/diagrams/${filename}`,
      filename,
    });
  } catch (error) {
    console.error("Upload failed:", error);
    return NextResponse.json(
      { error: "Failed to save uploaded image." },
      { status: 500 }
    );
  }
}
