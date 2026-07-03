# artie-viral

Daily sync of "viral" UGC videos from [viral.app](https://viral.app) into the
**Artie 20K+ UGC** Google Drive folder, so they can be pulled into paid ads.

Once a day it:

1. Lists tracked TikTok, Instagram, and Facebook videos (YouTube excluded —
   viral.app can't provide a downloadable file for YouTube) with 20,000+
   lifetime views, one `analytics/top-videos` call per platform so the
   100-item cap doesn't push lower-viewcount qualifying videos off the list.
2. Skips anything already synced (tracked in [data/synced-videos.json](data/synced-videos.json)).
3. For each new video, fetches its signed download URL, downloads it
   immediately, and uploads it to Drive as
   `{platform}_{accountUsername}_{viewCount}views_{platformVideoId}.mp4`.
4. Records success/failure per video so nothing is silently dropped from the
   dedupe list if an upload didn't actually happen — failed videos are
   retried on the next run.

## One-time setup

### 1. viral.app API key

Add to `.env`:

```
VIRAL_APP_API_KEY=...
```

### 2. Google OAuth client

This uses your own Google account (not a service account), because the
target folder is a normal "My Drive" folder — service accounts have no
storage quota of their own and generally can't create files in a regular
user's folder.

1. In [Google Cloud Console](https://console.cloud.google.com/), create/select a project.
2. Enable the **Google Drive API**.
3. Go to **APIs & Services > Credentials > Create Credentials > OAuth client ID**.
   - Application type: **Desktop app**.
4. Copy the Client ID and Client Secret into `.env`:

```
GOOGLE_CLIENT_ID=...
GOOGLE_CLIENT_SECRET=...
```

5. Run:

```
npm install
npm run auth:google
```

Open the printed URL, sign in with the Google account that has edit access
to the "Artie 20K+ UGC" folder, and approve access. The script prints a
`GOOGLE_REFRESH_TOKEN` — add that to `.env` too.

### 3. Run it locally once

```
npm run sync
```

This is the real end-to-end test — with an empty `data/synced-videos.json`
it will pick up the entire current backlog of qualifying videos. Check the
[Drive folder](https://drive.google.com/drive/folders/1uxgQ1YcK7XyuZstUYRrgrl7-AHS_14Rn)
afterwards to confirm.

### 4. Enable the daily schedule

The GitHub Actions workflow at
[.github/workflows/daily-sync.yml](.github/workflows/daily-sync.yml) runs
daily at 03:00 UTC and commits the updated dedupe state back to the repo.

1. Push this repo to GitHub (already done if you're reading this from there).
2. In **Settings > Actions > General > Workflow permissions**, select
   **Read and write permissions** (needed so the workflow can commit the
   updated state file back).
3. In **Settings > Secrets and variables > Actions**, add:
   - `VIRAL_APP_API_KEY`
   - `GOOGLE_CLIENT_ID`
   - `GOOGLE_CLIENT_SECRET`
   - `GOOGLE_REFRESH_TOKEN`
4. Trigger it once manually from the **Actions** tab
   (`workflow_dispatch`) to confirm it works before waiting for the
   schedule.

## Notes

- `data/synced-videos.json` is checked into git and updated by the workflow
  after every run — it's the durable dedupe state, not just a local cache.
- Videos whose `download_url` comes back null are recorded under
  `skippedNoDownload` and are *not* retried automatically (to avoid burning
  a viral.app credit on the detail call every day for a video that can
  never be downloaded). Delete the entry from `data/synced-videos.json` to
  force a retry.
- Videos that fail to download or upload are **not** marked synced or
  skipped, so they're retried on the next run.
