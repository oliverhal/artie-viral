// One-time local script: run `npm run auth:google`, approve access in the
// browser, then copy the printed GOOGLE_REFRESH_TOKEN into .env (and into
// the GitHub Actions secrets for the scheduled run).
import 'dotenv/config';
import http from 'node:http';
import { google } from 'googleapis';

const PORT = 53_682;
const REDIRECT_URI = `http://localhost:${PORT}`;

async function waitForAuthCode(): Promise<string> {
  return new Promise((resolve, reject) => {
    const server = http.createServer((req, res) => {
      if (!req.url) return;
      const url = new URL(req.url, REDIRECT_URI);
      const code = url.searchParams.get('code');
      const error = url.searchParams.get('error');

      if (error) {
        res.end('Authorization failed — check your terminal.');
        server.close();
        reject(new Error(`OAuth error: ${error}`));
        return;
      }
      if (code) {
        res.end('Authorized! You can close this tab and return to your terminal.');
        server.close();
        resolve(code);
      }
    });
    server.listen(PORT);
  });
}

async function main() {
  const clientId = process.env.GOOGLE_CLIENT_ID;
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET;
  if (!clientId || !clientSecret) {
    console.error(
      'Set GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET in .env first (from a Google Cloud OAuth client of type "Desktop app"). See README.md.'
    );
    process.exit(1);
  }

  const oauth2Client = new google.auth.OAuth2(clientId, clientSecret, REDIRECT_URI);
  const authUrl = oauth2Client.generateAuthUrl({
    access_type: 'offline',
    prompt: 'consent',
    scope: ['https://www.googleapis.com/auth/drive.file'],
  });

  console.log('\nOpen this URL and approve access with the Google account that can edit the "Artie 20K+ UGC" Drive folder:\n');
  console.log(authUrl);
  console.log(`\nWaiting for the redirect on ${REDIRECT_URI} ...\n`);

  const code = await waitForAuthCode();
  const { tokens } = await oauth2Client.getToken(code);

  if (!tokens.refresh_token) {
    console.error(
      '\nNo refresh_token was returned. This usually means this app was already authorized before. ' +
        'Revoke access at https://myaccount.google.com/permissions and re-run `npm run auth:google`.'
    );
    process.exit(1);
  }

  console.log('Success. Add this line to .env (and to your GitHub Actions secrets as GOOGLE_REFRESH_TOKEN):\n');
  console.log(`GOOGLE_REFRESH_TOKEN=${tokens.refresh_token}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
