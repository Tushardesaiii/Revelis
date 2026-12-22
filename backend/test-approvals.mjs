/**
 * Test the approvals endpoint with real credentials.
 * Run with: node test-approvals.mjs
 */
import { createRequire } from 'module';
const require = createRequire(import.meta.url);
const https = require('https');

const BASE_URL = 'https://revelis-backend-production-528b.up.railway.app';

function request(method, path, body, token) {
  return new Promise((resolve, reject) => {
    const url = new URL(BASE_URL + path);
    const bodyStr = body ? JSON.stringify(body) : null;
    const headers = {
      'Content-Type': 'application/json',
      'Accept': 'application/json',
    };
    if (token) headers['Authorization'] = `Bearer ${token}`;
    if (bodyStr) headers['Content-Length'] = Buffer.byteLength(bodyStr);

    const req = https.request({
      hostname: url.hostname,
      port: 443,
      path: url.pathname + url.search,
      method,
      headers,
    }, (res) => {
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => {
        try { resolve({ status: res.statusCode, body: JSON.parse(data) }); }
        catch { resolve({ status: res.statusCode, body: data }); }
      });
    });
    req.on('error', reject);
    if (bodyStr) req.write(bodyStr);
    req.end();
  });
}

async function run() {
  // Step 1: Login as tushar@speedmvps.com
  console.log('Step 1: Logging in as tushar@speedmvps.com...');
  const loginRes = await request('POST', '/auth/login', {
    email: 'tushar@speedmvps.com',
    password: 'TusharGTA5120@'
  });
  console.log('Login status:', loginRes.status);
  
  if (loginRes.status !== 200) {
    console.log('Login failed:', JSON.stringify(loginRes.body, null, 2));
    console.log('\nNote: Update the password in this script and retry.');
    return;
  }

  const token = loginRes.body?.data?.tokens?.accessToken;
  const user = loginRes.body?.data?.user;
  console.log('Logged in as:', user?.username, '| isPlatformAdmin:', user?.isPlatformAdmin);
  console.log('Token (first 40 chars):', token?.slice(0, 40));

  // Step 2: Test the approvals endpoint
  console.log('\nStep 2: Testing GET /platform/events/review...');
  const reviewRes = await request('GET', '/platform/events/review?status=draft', null, token);
  console.log('Review status:', reviewRes.status);
  console.log('Review response:', JSON.stringify(reviewRes.body, null, 2));
}

run().catch(err => {
  console.error('Fatal:', err.message);
  process.exit(1);
});