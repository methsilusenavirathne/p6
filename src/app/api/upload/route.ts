import { NextRequest, NextResponse } from "next/server";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import crypto from "node:crypto";
import { getCloudflareContext } from "@opennextjs/cloudflare";
import { getUploadDir } from "@/lib/uploads";
import { saveDiagramToD1 } from "@/lib/diagramStorage";

const UPLOAD_DIR = getUploadDir();

const MIME_TO_EXT: Record<string, string> = {
  "image/png": "png",
  "image/jpeg": "jpg",
  "image/jpg": "jpg",
  "image/webp": "webp",
  "image/gif": "gif",
  "image/svg+xml": "svg",
};

const EXT_TO_MIME: Record<string, string> = {
  png: "image/png",
  jpg: "image/jpeg",
  webp: "image/webp",
  gif: "image/gif",
  svg: "image/svg+xml",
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

    const filename = `${Date.now()}_${crypto.randomUUID().slice(0, 8)}.${ext}`;
    const bytes = await file.arrayBuffer();
    const contentType = EXT_TO_MIME[ext] || "application/octet-stream";

    // Check Cloudflare bindings (R2 bucket first, then D1 database fallback)
    let cfEnv: CloudflareEnv | undefined;
    try {
      const ctx = await getCloudflareContext({ async: true });
      cfEnv = ctx?.env as CloudflareEnv | undefined;
    } catch {
      cfEnv = undefined;
    }

    if (cfEnv?.DIAGRAMS_BUCKET) {
      await cfEnv.DIAGRAMS_BUCKET.put(filename, bytes, {
        httpMetadata: {
          contentType,
          cacheControl: "public, max-age=31536000, immutable",
        },
      });
      return NextResponse.json({
        url: `/api/diagrams/${filename}`,
        filename,
      });
    }

    if (cfEnv?.DB) {
      await saveDiagramToD1(cfEnv.DB, filename, contentType, bytes);
      return NextResponse.json({
        url: `/api/diagrams/${filename}`,
        filename,
      });
    }

    await mkdir(UPLOAD_DIR, { recursive: true });
    const fullPath = path.join(UPLOAD_DIR, filename);
    await writeFile(fullPath, Buffer.from(bytes));

    return NextResponse.json({
      url: `/api/diagrams/${filename}`,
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
