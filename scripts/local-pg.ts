import path from "path";
import fs from "fs";
import { PGlite } from "@electric-sql/pglite";
import { PGLiteSocketServer } from "@electric-sql/pglite-socket";

async function openPglite(dataDir: string): Promise<PGlite> {
  const pidFile = path.join(dataDir, "postmaster.pid");
  if (fs.existsSync(pidFile)) {
    fs.rmSync(pidFile, { force: true });
  }
  try {
    const db = new PGlite(dataDir);
    await db.waitReady;
    return db;
  } catch {
    fs.rmSync(dataDir, { recursive: true, force: true });
    fs.mkdirSync(dataDir, { recursive: true });
    const db = new PGlite(dataDir);
    await db.waitReady;
    return db;
  }
}

async function main() {
  const dataDir = path.join(process.cwd(), ".local-pg-data");
  fs.mkdirSync(dataDir, { recursive: true });

  const db = await openPglite(dataDir);

  // Compatibility shim for @electric-sql/pglite@0.3.16 + @electric-sql/pglite-socket@0.3.3
  const dbAny = db as unknown as Record<string, unknown>;
  if (typeof dbAny.execProtocolRawStream !== "function") {
    dbAny.execProtocolRawStream = async (
      message: Uint8Array,
      opts?: { onRawData?: (data: Uint8Array) => void }
    ) => {
      const res = await db.execProtocolRaw(message);
      if (opts?.onRawData && res.length > 0) opts.onRawData(res);
      return res;
    };
  }

  const check = await db.query<{ exists: boolean }>(
    `SELECT EXISTS (SELECT FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'User') AS exists;`
  );
  if (!check.rows[0]?.exists) {
    const migPath = path.join(
      process.cwd(),
      "prisma",
      "migrations",
      "0001_init",
      "migration.sql"
    );
    if (fs.existsSync(migPath)) {
      const sql = fs.readFileSync(migPath, "utf-8").replace(/^\uFEFF/, "");
      await db.exec(sql);
      console.log("Applied initial Prisma SQL migration to local PGlite.");
    }
  } else {
    await db.exec(
      'ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "passwordHash" TEXT;'
    );
  }

  const port = Number(process.env.LOCAL_PG_PORT || 5432);
  const server = new PGLiteSocketServer({
    db,
    port,
    host: "127.0.0.1",
    maxConnections: 20,
  });

  await server.start();
  console.log(
    `Local PostgreSQL (PGlite) listening on postgresql://postgres:postgres@127.0.0.1:${port}/roadmentor`
  );

  const shutdown = async () => {
    await server.stop();
    await db.close();
    process.exit(0);
  };
  process.on("SIGINT", shutdown);
  process.on("SIGTERM", shutdown);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
