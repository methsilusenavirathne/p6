import { NextRequest, NextResponse } from "next/server";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { getCloudflareContext } from "@opennextjs/cloudflare";
import { getUploadDir } from "@/lib/uploads";
import { readDiagramFromD1 } from "@/lib/diagramStorage";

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

    // Serve from Cloudflare R2 or D1 when bound on Cloudflare Workers
    let cfEnv: CloudflareEnv | undefined;
    try {
      const ctx = await getCloudflareContext({ async: true });
      cfEnv = ctx?.env as CloudflareEnv | undefined;
    } catch {
      cfEnv = undefined;
    }

    if (cfEnv?.DIAGRAMS_BUCKET) {
      const obj = await cfEnv.DIAGRAMS_BUCKET.get(safeName);
      if (obj) {
        const data = await obj.arrayBuffer();
        return new NextResponse(data, {
          status: 200,
          headers: {
            "Content-Type": obj.httpMetadata?.contentType || fallbackMime,
            "Cache-Control": "public, max-age=31536000, immutable",
          },
        });
      }
    }

    if (cfEnv?.DB) {
      const stored = await readDiagramFromD1(cfEnv.DB, safeName);
      if (stored) {
        const body = new Uint8Array(stored.data).buffer;
        return new NextResponse(body, {
          status: 200,
          headers: {
            "Content-Type": stored.contentType || fallbackMime,
            "Cache-Control": "public, max-age=31536000, immutable",
          },
        });
      }
      return NextResponse.json({ error: "Diagram not found" }, { status: 404 });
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
