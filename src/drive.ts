import fs from 'node:fs';
import { google } from 'googleapis';
import { config } from './config.js';
import { retryWithBackoff } from './retry.js';

function getOAuthClient() {
  if (!config.google.refreshToken) {
    throw new Error('GOOGLE_REFRESH_TOKEN is not set. Run `npm run auth:google` first.');
  }
  const client = new google.auth.OAuth2(config.google.clientId, config.google.clientSecret);
  client.setCredentials({ refresh_token: config.google.refreshToken });
  return client;
}

export async function uploadVideoToDrive(filePath: string, fileName: string): Promise<string> {
  const auth = getOAuthClient();
  const drive = google.drive({ version: 'v3', auth });

  return retryWithBackoff(
    async () => {
      const res = await drive.files.create({
        requestBody: {
          name: fileName,
          parents: [config.drive.folderId],
        },
        media: {
          mimeType: 'video/mp4',
          // Created fresh on every attempt — a read stream can only be consumed once.
          body: fs.createReadStream(filePath),
        },
        fields: 'id',
      });
      if (!res.data.id) throw new Error('Drive upload returned no file id');
      return res.data.id;
    },
    { label: `Drive upload of ${fileName}` }
  );
}
