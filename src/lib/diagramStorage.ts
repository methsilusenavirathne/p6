const CREATE_DIAGRAM_TABLE_SQL =
  'CREATE TABLE IF NOT EXISTS "DiagramAsset" ("filename" TEXT NOT NULL, "chunkIndex" INTEGER NOT NULL, "contentType" TEXT NOT NULL, "dataBase64" TEXT NOT NULL, "createdAt" TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, PRIMARY KEY ("filename", "chunkIndex"))';

// Keep each D1 bound parameter well under Cloudflare D1's 1 MB row/statement limit
const BASE64_CHUNK_SIZE = 450_000;

export async function saveDiagramToD1(
  db: D1DatabaseLike,
  filename: string,
  contentType: string,
  bytes: ArrayBuffer
): Promise<void> {
  await db.prepare(CREATE_DIAGRAM_TABLE_SQL).run();

  const base64 = Buffer.from(bytes).toString("base64");
  const statements: D1PreparedStatementLike[] = [];

  if (base64.length === 0) {
    statements.push(
      db
        .prepare(
          'INSERT OR REPLACE INTO "DiagramAsset" ("filename", "chunkIndex", "contentType", "dataBase64") VALUES (?, ?, ?, ?)'
        )
        .bind(filename, 0, contentType, "")
    );
  } else {
    let chunkIndex = 0;
    for (let offset = 0; offset < base64.length; offset += BASE64_CHUNK_SIZE) {
      const chunk = base64.slice(offset, offset + BASE64_CHUNK_SIZE);
      statements.push(
        db
          .prepare(
            'INSERT OR REPLACE INTO "DiagramAsset" ("filename", "chunkIndex", "contentType", "dataBase64") VALUES (?, ?, ?, ?)'
          )
          .bind(filename, chunkIndex, contentType, chunk)
      );
      chunkIndex += 1;
    }
  }

  if (statements.length === 1) {
    await statements[0].run();
  } else {
    await db.batch(statements);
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
