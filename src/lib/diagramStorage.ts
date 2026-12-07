const CREATE_DIAGRAM_TABLE_SQL =
  'CREATE TABLE IF NOT EXISTS "DiagramAsset" ("filename" TEXT NOT NULL, "chunkIndex" INTEGER NOT NULL, "contentType" TEXT NOT NULL, "dataBase64" TEXT NOT NULL, "createdAt" TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, PRIMARY KEY ("filename", "chunkIndex"))';

// Keep each D1 bound parameter small so multi-megabyte diagrams never hit D1 row or batch payload limits
const BASE64_CHUNK_SIZE = 200_000;

export async function saveDiagramToD1(
  db: D1DatabaseLike,
  filename: string,
  contentType: string,
  bytes: ArrayBuffer
): Promise<void> {
  await db.prepare(CREATE_DIAGRAM_TABLE_SQL).run();

  const base64 = Buffer.from(bytes).toString("base64");

  if (base64.length === 0) {
    await db
      .prepare(
        'INSERT OR REPLACE INTO "DiagramAsset" ("filename", "chunkIndex", "contentType", "dataBase64") VALUES (?, ?, ?, ?)'
      )
      .bind(filename, 0, contentType, "")
      .run();
    return;
  }

  let chunkIndex = 0;
  for (let offset = 0; offset < base64.length; offset += BASE64_CHUNK_SIZE) {
    const chunk = base64.slice(offset, offset + BASE64_CHUNK_SIZE);
    await db
      .prepare(
        'INSERT OR REPLACE INTO "DiagramAsset" ("filename", "chunkIndex", "contentType", "dataBase64") VALUES (?, ?, ?, ?)'
      )
      .bind(filename, chunkIndex, contentType, chunk)
      .run();
    chunkIndex += 1;
  }
}

export async function readDiagramFromD1(
  db: D1DatabaseLike,
  filename: string
): Promise<{ data: Uint8Array; contentType: string } | null> {
  try {
    const res = await db
      .prepare(
        'SELECT "contentType", "dataBase64" FROM "DiagramAsset" WHERE "filename" = ? ORDER BY "chunkIndex" ASC'
      )
      .bind(filename)
      .all<{ contentType: string; dataBase64: string }>();

    const rows = res?.results ?? [];
    if (rows.length === 0) return null;

    const joined = rows.map((r) => r.dataBase64).join("");
    const buf = Buffer.from(joined, "base64");
    return {
      data: new Uint8Array(buf.buffer, buf.byteOffset, buf.byteLength),
      contentType: rows[0].contentType || "application/octet-stream",
    };
  } catch {
    return null;
  }
}
