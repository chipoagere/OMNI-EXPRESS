// ============================================================
// OMNI EXPRESS — persistence backends for the shared store.
//
// Two interchangeable backends behind one interface:
//
//   • Postgres  — used whenever DATABASE_URL is set (Vercel / any serverless
//                 host, where the filesystem is read-only and per-instance).
//   • JSON file — the original single-file store, kept for local development
//                 and single-box deployments so nothing changes for them.
//
// Both expose an optimistic-locking contract: read() hands back the state plus
// the version it was read at, and write() only succeeds if nobody else has
// written since. That is what makes concurrent clerks safe on serverless,
// where several instances can process transactions at the same time.
// ============================================================

import fs from "fs";
import path from "path";

export interface Snapshot<T> {
  state: T;
  version: number;
}

export interface Backend<T> {
  /** Read current state. Returns null when nothing has been stored yet. */
  read(): Promise<Snapshot<T> | null>;
  /** Write, but only if the stored version still matches `expectedVersion`.
   *  Resolves false on a conflict so the caller can reload and retry. */
  write(state: T, expectedVersion: number): Promise<boolean>;
  /** Unconditional write — used by first-run seeding and factory reset. */
  overwrite(state: T): Promise<void>;
}

// ---- Postgres ----------------------------------------------------

/** The whole store lives in one row. That keeps the ledger a single atomic
 *  unit (no cross-table tearing) while the version column serialises writers.
 *  Splitting into real tables is the documented next step for scale. */
const SCHEMA = `
  CREATE TABLE IF NOT EXISTS omni_store (
    id         integer PRIMARY KEY,
    data       jsonb   NOT NULL,
    version    bigint  NOT NULL DEFAULT 0,
    updated_at timestamptz NOT NULL DEFAULT now(),
    CONSTRAINT omni_store_single_row CHECK (id = 1)
  );
`;

/** Only the `query(text, params)` form is used — explicit placeholders keep the
 *  driver's own parameterisation (and so its SQL-injection safety) in play. */
type SqlClient = {
  query(text: string, params?: unknown[]): Promise<Record<string, unknown>[]>;
};

let sqlClient: SqlClient | null = null;
let schemaReady: Promise<void> | null = null;

async function sql(): Promise<SqlClient> {
  if (!sqlClient) {
    // Imported lazily so file-backed deployments never need the driver.
    const { neon } = await import("@neondatabase/serverless");
    sqlClient = neon(process.env.DATABASE_URL!) as unknown as SqlClient;
  }
  return sqlClient;
}

/** Runs once per process — CREATE TABLE IF NOT EXISTS is cheap and idempotent,
 *  so a fresh database needs no separate migration step before first boot. */
async function ensureSchema(): Promise<void> {
  if (!schemaReady) {
    schemaReady = (async () => {
      const q = await sql();
      await q.query(SCHEMA);
    })().catch((err) => {
      schemaReady = null; // let a later request retry a transient failure
      throw err;
    });
  }
  return schemaReady;
}

function postgresBackend<T>(): Backend<T> {
  return {
    async read() {
      await ensureSchema();
      const q = await sql();
      const rows = await q.query("SELECT data, version FROM omni_store WHERE id = 1");
      if (!rows.length) return null;
      return {
        state: rows[0].data as T,
        version: Number(rows[0].version),
      };
    },

    async write(state, expectedVersion) {
      await ensureSchema();
      const q = await sql();
      const rows = await q.query(
        `UPDATE omni_store
            SET data = $1::jsonb, version = version + 1, updated_at = now()
          WHERE id = 1 AND version = $2
        RETURNING version`,
        [JSON.stringify(state), expectedVersion]
      );
      // No row updated => someone else wrote first; caller reloads and retries.
      return rows.length > 0;
    },

    async overwrite(state) {
      await ensureSchema();
      const q = await sql();
      await q.query(
        `INSERT INTO omni_store (id, data, version)
         VALUES (1, $1::jsonb, 0)
         ON CONFLICT (id) DO UPDATE
            SET data = EXCLUDED.data,
                version = omni_store.version + 1,
                updated_at = now()`,
        [JSON.stringify(state)]
      );
    },
  };
}

// ---- JSON file ---------------------------------------------------

const DATA_FILE =
  process.env.OMNI_DATA_FILE || path.join(process.cwd(), "omni-data.json");

/** The file backend is single-process, so its version counter only has to
 *  detect the impossible; it is carried in the file for symmetry. */
interface Versioned {
  __version?: number;
}

function fileBackend<T>(): Backend<T> {
  const writeFile = (state: T, version: number) => {
    const payload = { ...(state as object), __version: version };
    const data = JSON.stringify(payload, null, 2);
    // Temp file + atomic rename, so a crash mid-write can never leave a
    // half-written, corrupt ledger on disk.
    try {
      const tmp = `${DATA_FILE}.tmp`;
      fs.writeFileSync(tmp, data, "utf8");
      fs.renameSync(tmp, DATA_FILE);
    } catch {
      // rename can fail on some filesystems (e.g. Windows if the target is
      // locked); fall back to a direct write rather than losing the update.
      fs.writeFileSync(DATA_FILE, data, "utf8");
    }
  };

  return {
    async read() {
      if (!fs.existsSync(DATA_FILE)) return null;
      const parsed = JSON.parse(fs.readFileSync(DATA_FILE, "utf8")) as T & Versioned;
      const version = parsed.__version ?? 0;
      delete parsed.__version;
      return { state: parsed as T, version };
    },

    async write(state, expectedVersion) {
      // Node is single-threaded, so re-reading the version and writing with no
      // await in between is an atomic check-and-set: a second request that
      // loaded the same version cannot slip past this and clobber the first.
      let current = 0;
      if (fs.existsSync(DATA_FILE)) {
        const onDisk = JSON.parse(fs.readFileSync(DATA_FILE, "utf8")) as Versioned;
        current = onDisk.__version ?? 0;
      }
      if (current !== expectedVersion) return false;
      writeFile(state, expectedVersion + 1);
      return true;
    },

    async overwrite(state) {
      writeFile(state, 0);
    },
  };
}

// ---- Selection ---------------------------------------------------

export const usingPostgres = Boolean(process.env.DATABASE_URL);

/** Vercel, and serverless hosts generally, give each request a throwaway
 *  container with a read-only disk. The file backend cannot work there: the
 *  first write fails with EROFS and every balance would live only in the RAM
 *  of one short-lived instance. Fail loudly and specifically instead — an
 *  unconfigured database must never look like a working ledger. */
function assertBackendUsable(): void {
  const serverless = Boolean(process.env.VERCEL || process.env.AWS_LAMBDA_FUNCTION_NAME);
  if (serverless && !usingPostgres) {
    throw new Error(
      "DATABASE_URL is not set. OMNI is running on a serverless host, where the " +
        "filesystem is read-only and per-instance, so the JSON file store cannot " +
        "be used — transactions would be lost. Attach a Postgres database " +
        "(Vercel dashboard -> Storage -> Create Database -> Neon) and redeploy."
    );
  }
}

export function createBackend<T>(): Backend<T> {
  assertBackendUsable();
  return usingPostgres ? postgresBackend<T>() : fileBackend<T>();
}
