import { NextRequest, NextResponse } from "next/server";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { getCloudflareContext } from "@opennextjs/cloudflare";
import { getUploadDir } from "@/lib/uploads";

const UPLOAD_DIR = getUploadDir();

const EXT_TO_MIME: Record<string, string> = {
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".gif": "image/gif",
  ".svg": "image/svg+xml",
};

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ filename: string }> }
) {
  try {
    const { filename } = await context.params;
    const safeName = path.basename(filename);
    if (!safeName || safeName !== filename) {
      return NextResponse.json({ error: "Invalid filename" }, { status: 400 });
    }

    const ext = path.extname(safeName).toLowerCase();
    const fallbackMime = EXT_TO_MIME[ext] || "application/octet-stream";

    // Serve from Cloudflare R2 when bound on Cloudflare Workers
    try {
      const ctx = await getCloudflareContext({ async: true });
      const env = ctx?.env as CloudflareEnv | undefined;
      if (env?.DIAGRAMS_BUCKET) {
        const obj = await env.DIAGRAMS_BUCKET.get(safeName);
        if (!obj) {
          return NextResponse.json(
            { error: "Diagram not found" },
            { status: 404 }
          );
        }
        const data = await obj.arrayBuffer();
        return new NextResponse(data, {
          status: 200,
          headers: {
            "Content-Type": obj.httpMetadata?.contentType || fallbackMime,
            "Cache-Control": "public, max-age=31536000, immutable",
          },
        });
      }
    } catch {
      // Fall through to local filesystem
    }

    const fullPath = path.join(UPLOAD_DIR, safeName);
    const data = await readFile(fullPath);

    return new NextResponse(data, {
      status: 200,
      headers: {
        "Content-Type": fallbackMime,
        "Cache-Control": "public, max-age=31536000, immutable",
      },
    });
  } catch {
    return NextResponse.json({ error: "Diagram not found" }, { status: 404 });
  }
}
