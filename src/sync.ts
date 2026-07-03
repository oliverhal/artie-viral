import fs from 'node:fs';
import { config } from './config.js';
import { fetchTopVideosForPlatform, fetchVideoDownloadInfo, type ViralVideo } from './viralApp.js';
import { downloadToTempFile } from './download.js';
import { uploadVideoToDrive } from './drive.js';
import { loadState, saveState } from './state.js';

function sanitizeForFilename(value: string): string {
  return value.replace(/[^a-zA-Z0-9._-]/g, '_');
}

function buildFileName(video: ViralVideo): string {
  const username = sanitizeForFilename(video.accountUsername || 'unknown');
  return `${video.platform}_${username}_${video.viewCount}views_${video.platformVideoId}.mp4`;
}

async function main() {
  const state = loadState();
  const candidates: ViralVideo[] = [];

  for (const platform of config.platforms) {
    try {
      const videos = await fetchTopVideosForPlatform(platform);
      const qualifying = videos.filter(
        (v) => v.viewCount >= config.minViewCount && v.platform !== 'youtube'
      );
      console.log(
        `[list] ${platform}: ${videos.length} returned, ${qualifying.length} qualify (>=${config.minViewCount} views)`
      );
      candidates.push(...qualifying);
    } catch (err) {
      // A failed platform listing shouldn't stop the other platforms from being checked.
      console.error(`[list] Failed to fetch top videos for ${platform}:`, (err as Error).message);
    }
  }

  const newVideos = candidates.filter((v) => !state.synced[v.id] && !state.skippedNoDownload[v.id]);
  console.log(`[sync] ${candidates.length} qualifying videos total, ${newVideos.length} new to process`);

  let succeeded = 0;
  let failed = 0;
  let skippedNoDownload = 0;

  for (const video of newVideos) {
    const label = `${video.platform}/${video.accountUsername}/${video.platformVideoId}`;
    let tempPath: string | undefined;

    try {
      const detail = await fetchVideoDownloadInfo(video.platform, video.platformVideoId);

      if (!detail.download_url) {
        console.warn(`[skip] ${label}: download_url is null, skipping`);
        state.skippedNoDownload[video.id] = {
          platform: video.platform,
          platformVideoId: video.platformVideoId,
          reason: 'download_url was null',
          skippedAt: new Date().toISOString(),
        };
        saveState(state);
        skippedNoDownload++;
        continue;
      }

      const fileName = buildFileName(video);
      tempPath = await downloadToTempFile(detail.download_url, fileName);
      const driveFileId = await uploadVideoToDrive(tempPath, fileName);

      state.synced[video.id] = {
        platform: video.platform,
        platformVideoId: video.platformVideoId,
        accountUsername: video.accountUsername,
        viewCount: video.viewCount,
        driveFileId,
        syncedAt: new Date().toISOString(),
      };
      saveState(state);
      succeeded++;
      console.log(`[done] ${label} -> Drive file ${driveFileId}`);
    } catch (err) {
      // Not marked synced or skipped, so it's picked up again on the next run.
      failed++;
      console.error(`[fail] ${label}:`, (err as Error).message);
    } finally {
      if (tempPath && fs.existsSync(tempPath)) {
        fs.unlinkSync(tempPath);
      }
    }
  }

  console.log(
    `[sync] Done. ${succeeded} uploaded, ${failed} failed (will retry next run), ${skippedNoDownload} skipped (no download_url).`
  );
  if (failed > 0) {
    process.exitCode = 1;
  }
}

main().catch((err) => {
  console.error('[fatal]', err);
  process.exitCode = 1;
});
