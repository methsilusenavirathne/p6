import { PrismaClient } from "@prisma/client";
import { PrismaD1 } from "@prisma/adapter-d1";
import { getCloudflareContext } from "@opennextjs/cloudflare";

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
};

function getLocalPrisma(): PrismaClient {
  if (!globalForPrisma.prisma) {
    globalForPrisma.prisma = new PrismaClient({
      log: process.env.NODE_ENV === "development" ? ["error", "warn"] : ["error"],
    });
  }
  return globalForPrisma.prisma;
}

/**
 * Returns a Cloudflare D1-backed PrismaClient when running on Cloudflare Workers
 * with a `DB` D1 binding, or falls back to the local SQLite PrismaClient in local dev / Docker.
 */
export async function getPrisma(): Promise<PrismaClient> {
  try {
    const ctx = await getCloudflareContext({ async: true });
    const env = ctx?.env as CloudflareEnv | undefined;
    if (env?.DB) {
      const adapter = new PrismaD1(
        env.DB as unknown as ConstructorParameters<typeof PrismaD1>[0]
      );
      return new PrismaClient({ adapter });
    }
  } catch {
    // Not running inside Cloudflare Workers runtime — use local SQLite
  }

  return getLocalPrisma();
}
