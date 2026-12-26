import fs from "node:fs";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import { SCHEMA_SQL } from "./schema";
import { seedDatabase } from "./seed-data";

const globalForDb = globalThis as typeof globalThis & {
  __twiggyDb?: DatabaseSync;
  __twiggyDbPath?: string;
};

export function getDbPath(): string {
  if (process.env.TWIGGY_DB_PATH) {
    return path.resolve(process.env.TWIGGY_DB_PATH);
  }

  if (process.env.VERCEL === "1") {
    const sourcePath = path.join(process.cwd(), "data", "twiggy.db");
    const tempPath = "/tmp/twiggy-genie.db";

    if (!fs.existsSync(tempPath)) {
      fs.copyFileSync(sourcePath, tempPath);
    }

    return tempPath;
  }

  return path.join(process.cwd(), "data", "twiggy.db");
}

export function getUploadsDir(): string {
  const dir = path.join(path.dirname(getDbPath()), "uploads");
  fs.mkdirSync(dir, { recursive: true });
  return dir;
}

export function getDb(): DatabaseSync {
  const dbPath = getDbPath();
  if (globalForDb.__twiggyDb && globalForDb.__twiggyDbPath === dbPath) {
    return globalForDb.__twiggyDb;
  }

  if (dbPath !== ":memory:") {
    fs.mkdirSync(path.dirname(dbPath), { recursive: true });
  }

  const db = new DatabaseSync(dbPath);
  db.exec("PRAGMA journal_mode = WAL;");
  db.exec("PRAGMA foreign_keys = ON;");
  db.exec("PRAGMA busy_timeout = 5000;");
  db.exec(SCHEMA_SQL);
  ensureCheckoutColumns(db);
  seedDatabase(db);

  globalForDb.__twiggyDb = db;
  globalForDb.__twiggyDbPath = dbPath;
  return db;
}

/**
 * Safely migrates existing SQLite databases to include checkout delivery preferences
 * and packaging fee columns without deleting any existing data or IDs.
 */
function ensureCheckoutColumns(db: DatabaseSync): void {
  const migrations: Array<{ table: string; column: string; ddl: string }> = [
    { table: "order_confirmations", column: "packaging_fee", ddl: "INTEGER NOT NULL DEFAULT 0" },
    { table: "order_confirmations", column: "delivery_instruction", ddl: "TEXT" },
    { table: "order_confirmations", column: "custom_instruction", ddl: "TEXT" },
    { table: "order_confirmations", column: "cutlery_needed", ddl: "INTEGER NOT NULL DEFAULT 0" },
    { table: "order_confirmations", column: "napkins_needed", ddl: "INTEGER NOT NULL DEFAULT 0" },
    { table: "order_confirmations", column: "contactless", ddl: "INTEGER NOT NULL DEFAULT 0" },
    { table: "order_confirmations", column: "payment_method", ddl: "TEXT NOT NULL DEFAULT 'cod'" },
    { table: "orders", column: "packaging_fee", ddl: "INTEGER NOT NULL DEFAULT 0" },
    { table: "orders", column: "delivery_instruction", ddl: "TEXT" },
    { table: "orders", column: "custom_instruction", ddl: "TEXT" },
    { table: "orders", column: "cutlery_needed", ddl: "INTEGER NOT NULL DEFAULT 0" },
    { table: "orders", column: "napkins_needed", ddl: "INTEGER NOT NULL DEFAULT 0" },
    { table: "orders", column: "contactless", ddl: "INTEGER NOT NULL DEFAULT 0" },
    { table: "orders", column: "payment_method", ddl: "TEXT NOT NULL DEFAULT 'cod'" },
    { table: "order_confirmations", column: "distance_km", ddl: "REAL" },
    { table: "order_confirmations", column: "distance_surcharge", ddl: "INTEGER NOT NULL DEFAULT 0" },
    { table: "order_confirmations", column: "rain_surcharge", ddl: "INTEGER NOT NULL DEFAULT 0" },
    { table: "order_confirmations", column: "is_raining", ddl: "INTEGER NOT NULL DEFAULT 0" },
    { table: "order_confirmations", column: "tip_amount", ddl: "INTEGER NOT NULL DEFAULT 0" },
    { table: "orders", column: "distance_km", ddl: "REAL" },
    { table: "orders", column: "distance_surcharge", ddl: "INTEGER NOT NULL DEFAULT 0" },
    { table: "orders", column: "rain_surcharge", ddl: "INTEGER NOT NULL DEFAULT 0" },
    { table: "orders", column: "is_raining", ddl: "INTEGER NOT NULL DEFAULT 0" },
    { table: "orders", column: "tip_amount", ddl: "INTEGER NOT NULL DEFAULT 0" },
  ];

  const existingByTable = new Map<string, Set<string>>();
  for (const m of migrations) {
    if (!existingByTable.has(m.table)) {
      const cols = db.prepare(`PRAGMA table_info(${m.table})`).all() as Array<{ name: string }>;
      existingByTable.set(m.table, new Set(cols.map((c) => c.name)));
    }
    if (!existingByTable.get(m.table)!.has(m.column)) {
      db.exec(`ALTER TABLE ${m.table} ADD COLUMN ${m.column} ${m.ddl}`);
    }
  }

  // Ensure Play & Win game titles reflect the upgraded branding on existing DBs
  db.prepare(
    "UPDATE game_config SET title = 'Masala Mind', description = 'Think fast. Win tasty rewards!' WHERE game_key = 'food_quiz' AND title = 'Food Quiz'"
  ).run();
  db.prepare(
    "UPDATE game_config SET title = 'Scratch & Sizzle', description = 'Scratch it. Reveal your surprise!' WHERE game_key = 'scratch_win' AND title = 'Scratch & Win'"
  ).run();
  db.prepare(
    "UPDATE game_config SET title = 'Spin Tadka', description = 'One spin. One tasty surprise!' WHERE game_key = 'spin_win' AND title = 'Spin & Win'"
  ).run();
}

/**
 * Helper to run a synchronous SQLite transaction safely with BEGIN IMMEDIATE.
 */
export function withTransaction<T>(db: DatabaseSync, fn: () => T): T {
  db.exec("BEGIN IMMEDIATE");
  try {
    const result = fn();
    db.exec("COMMIT");
    return result;
  } catch (err) {
    try {
      db.exec("ROLLBACK");
    } catch {
      // Ignore rollback errors if transaction already ended
    }
    throw err;
  }
}
