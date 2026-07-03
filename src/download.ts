import { pipeline } from 'node:stream/promises';
import { Readable } from 'node:stream';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

/**
 * Downloads immediately (no caching) since viral.app's download_url is a
 * signed CDN link with an expiry.
 */
export async function downloadToTempFile(url: string, suggestedName: string): Promise<string> {
  const res = await fetch(url);
  if (!res.ok || !res.body) {
    throw new Error(`Failed to download video: ${res.status} ${res.statusText}`);
  }
  const tempPath = path.join(os.tmpdir(), `viral-sync-${Date.now()}-${suggestedName}`);
  await pipeline(Readable.fromWeb(res.body as any), fs.createWriteStream(tempPath));
  return tempPath;
}
