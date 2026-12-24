import path from 'path';
import { writeFile, mkdir, readdir, rm, readFile, stat } from 'node:fs/promises';

export const BACKUP_DIR = '.crucible/backups';
export const MAX_BACKUPS = 5;
/** Marks a backed-up file whose path is relative to the project, not to the components folder. */
export const PROJECT_PREFIX = '@project/';

export async function backupFile(cwd: string, timestamp: string, hashKey: string, content: string) {
  const dest = path.join(cwd, BACKUP_DIR, timestamp, hashKey);
  await mkdir(path.dirname(dest), { recursive: true });
  await writeFile(dest, content, 'utf-8');
}

/** Backups are grouped one directory per run (ISO timestamp, sorts lexicographically). */
export async function pruneBackups(cwd: string, keep = MAX_BACKUPS) {
  const dir = path.join(cwd, BACKUP_DIR);
  let entries: string[];
  try {
    entries = await readdir(dir);
  } catch {
    return;
  }
  const stale = entries.sort().slice(0, Math.max(0, entries.length - keep));
  for (const name of stale) {
    await rm(path.join(dir, name), { recursive: true, force: true });
  }
}

export interface BackupRun {
  timestamp: string;
  files: string[]; // hashKeys, e.g. Button/Button.tsx
}

async function walk(root: string, rel = ''): Promise<string[]> {
  const out: string[] = [];
  for (const name of await readdir(path.join(root, rel))) {
    const next = rel ? `${rel}/${name}` : name;
    if ((await stat(path.join(root, next))).isDirectory()) out.push(...(await walk(root, next)));
    else out.push(next);
  }
  return out;
}

/** Newest first. */
export async function listBackups(cwd: string): Promise<BackupRun[]> {
  const dir = path.join(cwd, BACKUP_DIR);
  let runs: string[];
  try {
    runs = await readdir(dir);
  } catch {
    return [];
  }
  const result: BackupRun[] = [];
  for (const timestamp of runs.sort().reverse()) {
    result.push({ timestamp, files: (await walk(path.join(dir, timestamp))).sort() });
  }
  return result;
}

export async function readBackup(cwd: string, timestamp: string, hashKey: string): Promise<string> {
  return readFile(path.join(cwd, BACKUP_DIR, timestamp, hashKey), 'utf-8');
}
