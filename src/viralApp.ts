import { config, type Platform } from './config.js';
import { retryWithBackoff } from './retry.js';

export interface ViralVideo {
  id: string;
  platformVideoId: string;
  platform: string;
  accountUsername: string;
  viewCount: number;
  publishedDate: string;
}

export interface ViralVideoDetail {
  download_url: string | null;
  duration_seconds: number | null;
  [key: string]: unknown;
}

async function viralAppFetch(path: string): Promise<any> {
  const url = `${config.viralApp.baseUrl}${path}`;
  return retryWithBackoff(
    async () => {
      const res = await fetch(url, {
        headers: { 'x-api-key': config.viralApp.apiKey },
      });
      if (!res.ok) {
        throw new Error(`viral.app returned ${res.status} ${res.statusText} for ${path}`);
      }
      return res.json();
    },
    { label: `GET ${path}` }
  );
}

/**
 * Fetches lifetime top videos for a single platform. Called once per platform
 * (rather than one combined call) so the 100-item cap doesn't push
 * lower-viewcount qualifying videos on other platforms out of the window.
 */
export async function fetchTopVideosForPlatform(platform: Platform): Promise<ViralVideo[]> {
  const today = new Date().toISOString().slice(0, 10);
  const params = new URLSearchParams({
    'dateRange[from]': '2024-01-01',
    'dateRange[to]': today,
    limit: '100',
    metric: 'viewCount',
    platforms: platform,
  });
  const data = await viralAppFetch(`/analytics/top-videos?${params.toString()}`);
  const videos: ViralVideo[] = Array.isArray(data) ? data : (data.videos ?? data.data ?? []);
  return videos;
}

/**
 * Costs 1 extra credit on viral.app's plan — only call for videos that
 * aren't already synced.
 */
export async function fetchVideoDownloadInfo(
  platform: string,
  platformVideoId: string
): Promise<ViralVideoDetail> {
  return viralAppFetch(`/live/${platform}/videos/${platformVideoId}`);
}
