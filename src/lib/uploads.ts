import path from "node:path";

/**
 * Resolves the directory where uploaded physics diagrams are stored.
 * Set UPLOAD_DIR (e.g. "/data/uploads/diagrams") when deploying with a
 * persistent volume on Railway, Fly.io, Render, or Docker.
 */
export function getUploadDir(): string {
  if (process.env.UPLOAD_DIR?.trim()) {
    return path.resolve(process.env.UPLOAD_DIR.trim());
  }
  return path.join(process.cwd(), "public", "uploads", "diagrams");
}
