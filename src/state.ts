import fs from 'node:fs';
import path from 'node:path';

const STATE_PATH = path.join(process.cwd(), 'data', 'synced-videos.json');

export interface SyncedEntry {
  platform: string;
  platformVideoId: string;
  accountUsername: string;
  viewCount: number;
  driveFileId: string;
  syncedAt: string;
}

export interface SkippedEntry {
  platform: string;
  platformVideoId: string;
  reason: string;
  skippedAt: string;
}

export interface State {
  synced: Record<string, SyncedEntry>;
  // Videos whose download_url came back null. Kept separate from `synced`
  // so they're never mistaken for uploaded, but also excluded from the
  // detail-fetch loop so a permanently-null video doesn't burn a viral.app
  // credit every single day. Delete an entry here to force a retry.
  skippedNoDownload: Record<string, SkippedEntry>;
}

function emptyState(): State {
  return { synced: {}, skippedNoDownload: {} };
}

export function loadState(): State {
  if (!fs.existsSync(STATE_PATH)) return emptyState();
  const raw = fs.readFileSync(STATE_PATH, 'utf-8');
  if (!raw.trim()) return emptyState();
  const parsed = JSON.parse(raw);
  return {
    synced: parsed.synced ?? {},
    skippedNoDownload: parsed.skippedNoDownload ?? {},
  };
}

export function saveState(state: State): void {
  fs.mkdirSync(path.dirname(STATE_PATH), { recursive: true });
  fs.writeFileSync(STATE_PATH, `${JSON.stringify(state, null, 2)}\n`);
}
