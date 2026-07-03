import 'dotenv/config';

function required(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`Missing required env var: ${name}`);
  return value;
}

export const PLATFORMS = ['tiktok', 'instagram', 'facebook'] as const;
export type Platform = (typeof PLATFORMS)[number];

export const config = {
  viralApp: {
    apiKey: required('VIRAL_APP_API_KEY'),
    baseUrl: 'https://viral.app/api/v1',
  },
  google: {
    clientId: required('GOOGLE_CLIENT_ID'),
    clientSecret: required('GOOGLE_CLIENT_SECRET'),
    // Not required at import time: authSetup.ts is what produces this value.
    refreshToken: process.env.GOOGLE_REFRESH_TOKEN ?? '',
  },
  drive: {
    folderId: process.env.DRIVE_FOLDER_ID ?? '1uxgQ1YcK7XyuZstUYRrgrl7-AHS_14Rn',
  },
  minViewCount: 20_000,
  platforms: PLATFORMS,
};
