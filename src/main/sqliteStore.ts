import { existsSync } from 'node:fs';
import { dirname } from 'node:path';
import { mkdir } from 'node:fs/promises';
import { spawn } from 'node:child_process';

type DatabaseSyncConstructor = new (path: string) => {
  exec: (sql: string) => void;
  prepare: (sql: string) => {
    run: (...values: unknown[]) => unknown;
    get: (...values: unknown[]) => Record<string, unknown> | undefined;
    all: (...values: unknown[]) => Array<Record<string, unknown>>;
  };
};

type BackupPayload = {
  version: 1;
  exportedAt: string;
  users: unknown[];
  employees: unknown[];
  attendanceRecords: unknown[];
  correctionRequests?: unknown[];
  leaveOvertimeRequests: unknown[];
  roles: unknown[];
  attendanceRules: unknown[];
  departments?: unknown[];
  positions?: unknown[];
  holidays?: unknown[];
  shifts?: unknown[];
  approvalHistories?: unknown[];
  auditLogs?: unknown[];
  migrationLogs?: unknown[];
};

type SQLiteStatus =
  | { available: false; path: string; hasData: false; entityCount: 0 }
  | { available: true; path: string; hasData: boolean; entityCount: number; updatedAt?: string; exists: boolean };

const collections = [
  'users',
  'employees',
  'attendanceRecords',
  'correctionRequests',
  'leaveOvertimeRequests',
  'roles',
  'attendanceRules',
  'departments',
  'positions',
  'holidays',
  'shifts',
  'approvalHistories',
  'auditLogs',
  'migrationLogs'
] as const;

type CollectionName = (typeof collections)[number];

const getCollection = (payload: BackupPayload, collection: CollectionName): unknown[] =>
  (payload[collection as keyof BackupPayload] as unknown[] | undefined) ?? [];

export class SQLiteStore {
  private database?: InstanceType<DatabaseSyncConstructor>;
  private available = false;
  private backend: 'node' | 'python' | 'none' = 'none';

  constructor(private readonly filePath: string) {}

  async init(): Promise<boolean> {
    if (this.database) return this.available;
    if (this.available && this.backend === 'python') return true;

    try {
      await mkdir(dirname(this.filePath), { recursive: true });
      const sqliteModule = await import('node:sqlite');
      const DatabaseSync = sqliteModule.DatabaseSync as DatabaseSyncConstructor;
      this.database = new DatabaseSync(this.filePath);
      this.database.exec(`
        CREATE TABLE IF NOT EXISTS metadata (
          key TEXT PRIMARY KEY,
          value TEXT NOT NULL
        );
        CREATE TABLE IF NOT EXISTS entities (
          collection TEXT NOT NULL,
          id TEXT NOT NULL,
          json TEXT NOT NULL,
          updated_at TEXT NOT NULL,
          PRIMARY KEY (collection, id)
        );
        CREATE INDEX IF NOT EXISTS idx_entities_collection ON entities(collection);
      `);
      this.available = true;
      this.backend = 'node';
      return true;
    } catch (error) {
      console.warn('node:sqlite is unavailable, trying python sqlite3:', error);
      try {
        await runPythonSQLite('status', this.filePath);
        this.available = true;
        this.backend = 'python';
        return true;
      } catch (pythonError) {
        console.warn('SQLite is unavailable:', pythonError);
        this.available = false;
        this.backend = 'none';
        return false;
      }
    }
  }

  async status(): Promise<SQLiteStatus> {
    const available = await this.init();
    if (!available || !this.database) {
      if (available && this.backend === 'python') {
        return (await runPythonSQLite('status', this.filePath)) as SQLiteStatus;
      }
      return { available: false as const, path: this.filePath, hasData: false, entityCount: 0 };
    }

    const countRow = this.database.prepare('SELECT COUNT(*) AS count FROM entities').get();
    const updatedRow = this.database.prepare("SELECT value FROM metadata WHERE key = 'updatedAt'").get();
    const entityCount = Number(countRow?.count ?? 0);
    return {
      available: true as const,
      path: this.filePath,
      hasData: entityCount > 0,
      entityCount,
      updatedAt: typeof updatedRow?.value === 'string' ? updatedRow.value : undefined,
      exists: existsSync(this.filePath)
    };
  }

  async save(payload: BackupPayload): Promise<void> {
    const available = await this.init();
    if (!available) throw new Error('SQLite 当前不可用');
    if (this.backend === 'python') {
      await runPythonSQLite('save', this.filePath, payload);
      return;
    }
    if (!this.database) throw new Error('SQLite 当前不可用');

    const now = new Date().toISOString();
    const insert = this.database.prepare(
      'INSERT INTO entities (collection, id, json, updated_at) VALUES (?, ?, ?, ?) ON CONFLICT(collection, id) DO UPDATE SET json = excluded.json, updated_at = excluded.updated_at'
    );
    const deleteCollection = this.database.prepare('DELETE FROM entities WHERE collection = ?');
    const setMetadata = this.database.prepare(
      'INSERT INTO metadata (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value'
    );

    this.database.exec('BEGIN');
    try {
      for (const collection of collections) {
        deleteCollection.run(collection);
        for (const item of getCollection(payload, collection)) {
          const id = String((item as { id?: unknown }).id ?? crypto.randomUUID());
          insert.run(collection, id, JSON.stringify(item), now);
        }
      }
      setMetadata.run('version', String(payload.version));
      setMetadata.run('exportedAt', payload.exportedAt);
      setMetadata.run('updatedAt', now);
      this.database.exec('COMMIT');
    } catch (error) {
      this.database.exec('ROLLBACK');
      throw error;
    }
  }

  async load(): Promise<BackupPayload | null> {
    const available = await this.init();
    if (!available) return null;
    if (this.backend === 'python') {
      return (await runPythonSQLite('load', this.filePath)) as BackupPayload | null;
    }
    if (!this.database) return null;

    const rows = this.database.prepare('SELECT collection, json FROM entities ORDER BY collection, id').all();
    if (rows.length === 0) return null;

    const payload: BackupPayload = {
      version: 1,
      exportedAt: new Date().toISOString(),
      users: [],
      employees: [],
      attendanceRecords: [],
      correctionRequests: [],
      leaveOvertimeRequests: [],
      roles: [],
      attendanceRules: [],
      departments: [],
      positions: [],
      holidays: [],
      shifts: [],
      approvalHistories: [],
      auditLogs: [],
      migrationLogs: []
    };

    for (const row of rows) {
      const collection = row.collection as CollectionName;
      if (!collections.includes(collection)) continue;
      const list = payload[collection as keyof BackupPayload] as unknown[];
      list.push(JSON.parse(String(row.json)));
    }

    const exportedAt = this.database.prepare("SELECT value FROM metadata WHERE key = 'exportedAt'").get();
    if (typeof exportedAt?.value === 'string') payload.exportedAt = exportedAt.value;
    return payload;
  }
}

const pythonCollections = JSON.stringify(collections);
const pythonSQLiteScript = String.raw`
import json
import os
import sqlite3
import sys

collections = json.loads(sys.argv[3])
mode = sys.argv[1]
path = sys.argv[2]
os.makedirs(os.path.dirname(path), exist_ok=True)

def connect():
    conn = sqlite3.connect(path)
    conn.execute("CREATE TABLE IF NOT EXISTS metadata (key TEXT PRIMARY KEY, value TEXT NOT NULL)")
    conn.execute("""
        CREATE TABLE IF NOT EXISTS entities (
          collection TEXT NOT NULL,
          id TEXT NOT NULL,
          json TEXT NOT NULL,
          updated_at TEXT NOT NULL,
          PRIMARY KEY (collection, id)
        )
    """)
    conn.execute("CREATE INDEX IF NOT EXISTS idx_entities_collection ON entities(collection)")
    return conn

def status(conn):
    count = conn.execute("SELECT COUNT(*) FROM entities").fetchone()[0]
    updated = conn.execute("SELECT value FROM metadata WHERE key = 'updatedAt'").fetchone()
    print(json.dumps({
        "available": True,
        "path": path,
        "hasData": count > 0,
        "entityCount": count,
        "updatedAt": updated[0] if updated else None,
        "exists": os.path.exists(path)
    }, ensure_ascii=False))

conn = connect()

if mode == "status":
    status(conn)
elif mode == "save":
    payload = json.loads(sys.stdin.read())
    now = __import__("datetime").datetime.utcnow().isoformat() + "Z"
    with conn:
        for collection in collections:
            conn.execute("DELETE FROM entities WHERE collection = ?", (collection,))
            for item in payload.get(collection, []) or []:
                item_id = str(item.get("id") or "")
                if not item_id:
                    continue
                conn.execute(
                    "INSERT INTO entities (collection, id, json, updated_at) VALUES (?, ?, ?, ?) ON CONFLICT(collection, id) DO UPDATE SET json = excluded.json, updated_at = excluded.updated_at",
                    (collection, item_id, json.dumps(item, ensure_ascii=False), now)
                )
        conn.execute("INSERT INTO metadata (key, value) VALUES ('version', ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value", (str(payload.get("version", 1)),))
        conn.execute("INSERT INTO metadata (key, value) VALUES ('exportedAt', ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value", (payload.get("exportedAt") or now,))
        conn.execute("INSERT INTO metadata (key, value) VALUES ('updatedAt', ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value", (now,))
    status(conn)
elif mode == "load":
    rows = conn.execute("SELECT collection, json FROM entities ORDER BY collection, id").fetchall()
    if not rows:
        print("null")
    else:
        payload = {
            "version": 1,
            "exportedAt": (__import__("datetime").datetime.utcnow().isoformat() + "Z"),
            "users": [],
            "employees": [],
            "attendanceRecords": [],
            "correctionRequests": [],
            "leaveOvertimeRequests": [],
            "roles": [],
            "attendanceRules": [],
            "departments": [],
            "positions": [],
            "holidays": [],
            "shifts": [],
            "approvalHistories": [],
            "auditLogs": [],
            "migrationLogs": []
        }
        exported = conn.execute("SELECT value FROM metadata WHERE key = 'exportedAt'").fetchone()
        if exported:
            payload["exportedAt"] = exported[0]
        for collection, raw in rows:
            if collection in payload:
                payload[collection].append(json.loads(raw))
        print(json.dumps(payload, ensure_ascii=False))
else:
    raise SystemExit("unknown mode")
`;

const runPythonSQLite = (
  mode: 'status' | 'save' | 'load',
  filePath: string,
  payload?: BackupPayload
): Promise<unknown> =>
  new Promise((resolve, reject) => {
    const child = spawn('python3', ['-c', pythonSQLiteScript, mode, filePath, pythonCollections], {
      stdio: ['pipe', 'pipe', 'pipe']
    });
    const stdout: Buffer[] = [];
    const stderr: Buffer[] = [];
    child.stdout.on('data', (chunk) => stdout.push(Buffer.from(chunk)));
    child.stderr.on('data', (chunk) => stderr.push(Buffer.from(chunk)));
    child.on('error', reject);
    child.on('close', (code) => {
      if (code !== 0) {
        reject(new Error(Buffer.concat(stderr).toString('utf-8') || `python3 exited with ${code}`));
        return;
      }
      const output = Buffer.concat(stdout).toString('utf-8').trim();
      resolve(output ? JSON.parse(output) : null);
    });
    if (payload) child.stdin.write(JSON.stringify(payload));
    child.stdin.end();
  });
