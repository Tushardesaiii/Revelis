/**
 * Test the event creation endpoint with real credentials.
 * Run with: node test-event-create.mjs
 */
import { createRequire } from 'module';
const require = createRequire(import.meta.url);
const https = require('https');

const BASE_URL = 'https://revelis-backend-production-528b.up.railway.app';
const EMAIL = 'tushar@speedmvps.com';
const PASSWORD = 'TusharGTA5120@';

function request(method, path, body, token, extraHeaders = {}) {
  return new Promise((resolve, reject) => {
    const url = new URL(BASE_URL + path);
    const bodyStr = body ? JSON.stringify(body) : null;
    const headers = {
      'Content-Type': 'application/json',
      'Accept': 'application/json',
      ...extraHeaders,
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
  // Step 1: Login
  console.log('Step 1: Logging in...');
  const loginRes = await request('POST', '/auth/login', { email: EMAIL, password: PASSWORD });
  if (loginRes.status !== 200) {
    console.log('Login failed:', JSON.stringify(loginRes.body, null, 2));
    return;
  }
  const token = loginRes.body?.data?.tokens?.accessToken;
  const user = loginRes.body?.data?.user;
  console.log('Logged in as:', user?.username, '| isPlatformAdmin:', user?.isPlatformAdmin);

  // Step 2: Get tenants to find the slug
  console.log('\nStep 2: Getting tenants...');
  const tenantsRes = await request('GET', '/tenants', null, token);
  if (tenantsRes.status !== 200) {
    console.log('Tenants failed:', JSON.stringify(tenantsRes.body, null, 2));
    return;
  }
  const tenants = tenantsRes.body?.data ?? [];
  console.log('Tenants:', tenants.map(t => `${t.tenant?.name} (${t.tenant?.slug})`).join(', '));
  
  if (tenants.length === 0) {
    console.log('No tenants found — user has no organizer workspace');
    return;
  }
  const tenantSlug = tenants[0].tenant.slug;
  console.log('Using tenant slug:', tenantSlug);

  // Step 3: Try creating an event
  console.log('\nStep 3: Testing POST /events (event creation)...');
  const now = new Date();
  const start = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000); // 1 week from now
  const end = new Date(start.getTime() + 3 * 60 * 60 * 1000); // 3 hours later

  const eventRes = await request('POST', '/events', {
    title: 'Test Event ' + Date.now(),
    description: 'A test event to diagnose the creation flow',
    startDateTime: start.toISOString(),
    endDateTime: end.toISOString(),
    timezone: 'Asia/Kolkata',
    status: 'draft',
  }, token, { 'x-tenant-slug': tenantSlug });

  console.log('Event creation status:', eventRes.status);
  if (eventRes.status === 201 || eventRes.status === 200) {
    console.log('✅ Event created successfully!');
    console.log('Event ID:', eventRes.body?.data?.id);
    console.log('Event slug:', eventRes.body?.data?.slug);
  } else {
    console.log('❌ Event creation failed:');
    console.log(JSON.stringify(eventRes.body, null, 2));
  }
}

run().catch(err => {
  console.error('Fatal:', err.message);
  process.exit(1);
});