import { chromium } from 'playwright';

const FRONTEND_URL = process.env.FRONTEND_URL || 'http://localhost:3000';
const BACKEND_URL = process.env.BACKEND_URL || 'http://localhost:8080';
const AI_URL = process.env.AI_SERVICE_URL || 'http://localhost:8000';
const KYC_URL = process.env.WORKER_KYC_URL || 'http://localhost:8001';
const DEMO_PASSWORD = process.env.CI_DEMO_PASSWORD || 'Password123!';
const ADMIN_EMAIL = process.env.CI_ADMIN_EMAIL || 'admin@infrapulse.gov.in';
const ADMIN_PASSWORD = process.env.CI_ADMIN_PASSWORD || 'Admin@InfraPulse2025!';

const ROLE_LOGINS = [
  { role: 'PLATFORM_ADMIN', email: ADMIN_EMAIL, password: ADMIN_PASSWORD, expectedPaths: ['/command-center', '/projects', '/smartbid', '/audit-trail'] },
  { role: 'PROJECT_MANAGER', email: 'pm@infrapulse.gov.in', password: DEMO_PASSWORD, expectedPaths: ['/overview', '/command-center', '/smartbid'] },
  { role: 'VENDOR', email: 'vendor@infrapulse.gov.in', password: DEMO_PASSWORD, expectedPaths: ['/my-work', '/smartbid', '/workertrust', '/evidence'] },
  { role: 'FIELD_ENGINEER', email: 'field@infrapulse.gov.in', password: DEMO_PASSWORD, expectedPaths: ['/human-review', '/corrective-actions'] },
  { role: 'FINANCE_OFFICER', email: 'finance@infrapulse.gov.in', password: DEMO_PASSWORD, expectedPaths: ['/milestones', '/smartbid', '/analytics'] },
];

async function assertBackendAndAiHealth() {
  const aiReady = await fetch(`${AI_URL}/ready`);
  if (!aiReady.ok) throw new Error(`AI service /ready failed: ${aiReady.status}`);

  const kycReady = await fetch(`${KYC_URL}/ready`);
  if (!kycReady.ok) throw new Error(`Worker KYC /ready failed: ${kycReady.status}`);

  const anonProm = await fetch(`${BACKEND_URL}/actuator/prometheus`);
  if (anonProm.status !== 401) {
    throw new Error(`Expected anonymous /actuator/prometheus to return 401, got ${anonProm.status}`);
  }

  const loginRes = await fetch(`${BACKEND_URL}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-Correlation-ID': 'ci-e2e-trace-001' },
    body: JSON.stringify({ email: ADMIN_EMAIL, password: ADMIN_PASSWORD }),
  });
  if (!loginRes.ok) throw new Error(`Admin API login failed: ${loginRes.status}`);
  if (loginRes.headers.get('x-correlation-id') !== 'ci-e2e-trace-001') {
    throw new Error('Backend failed to echo X-Correlation-ID header on login response');
  }
  const loginPayload = await loginRes.json();
  const accessToken = loginPayload?.data?.accessToken ?? loginPayload?.accessToken;
  if (!accessToken) {
    throw new Error('Admin login response missing data.accessToken');
  }

  const adminProm = await fetch(`${BACKEND_URL}/actuator/prometheus`, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  if (!adminProm.ok) throw new Error(`Admin /actuator/prometheus failed: ${adminProm.status}`);
  const promText = await adminProm.text();
  if (!promText.includes('infrapulse_auth_login_attempts_total')) {
    throw new Error('Prometheus exposition missing infrapulse_auth_login_attempts_total counter');
  }

  const kycHealth = await fetch(`${BACKEND_URL}/api/v1/workertrust/kyc/health`, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  if (!kycHealth.ok) throw new Error(`WorkerKYC health relay failed: ${kycHealth.status}`);
}

async function runBrowserChecks() {
  const launchOpts = { headless: true, args: ['--no-sandbox', '--disable-setuid-sandbox'] };
  if (process.env.CHROME_EXECUTABLE_PATH) {
    launchOpts.executablePath = process.env.CHROME_EXECUTABLE_PATH;
  }

  const browser = await chromium.launch(launchOpts);
  const consoleErrors = [];

  try {
    // 1. Public Vision & unauthenticated redirect guard
    const pubContext = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const pubPage = await pubContext.newPage();
    pubPage.on('pageerror', (err) => consoleErrors.push(`pageerror: ${err.message}`));

    await pubPage.goto(`${FRONTEND_URL}/command-center`, { waitUntil: 'domcontentloaded' });
    await pubPage.waitForURL('**/login', { timeout: 10000 });

    await pubPage.goto(`${FRONTEND_URL}/public`, { waitUntil: 'networkidle' });
    const publicText = await pubPage.textContent('body');
    if (!publicText || !publicText.includes('InfraPulse')) {
      throw new Error('Public Vision portal failed to render expected branding');
    }
    await pubContext.close();

    // 2. Authenticate and navigate key routes across all 5 internal roles
    for (const entry of ROLE_LOGINS) {
      const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
      const page = await ctx.newPage();
      page.on('pageerror', (err) => consoleErrors.push(`${entry.role} pageerror: ${err.message}`));

      await page.goto(`${FRONTEND_URL}/login`, { waitUntil: 'networkidle' });
      await page.fill('input[type="email"]', entry.email);
      await page.fill('input[type="password"]', entry.password);
      await page.click('button[type="submit"]');
      await page.waitForFunction(() => !window.location.pathname.endsWith('/login'), { timeout: 15000 });

      for (const route of entry.expectedPaths) {
        await page.goto(`${FRONTEND_URL}${route}`, { waitUntil: 'networkidle' });
        const bodyLen = ((await page.textContent('body')) || '').trim().length;
        if (bodyLen < 50) {
          throw new Error(`Blank render on ${route} for role ${entry.role}`);
        }
      }
      await ctx.close();
    }

    if (consoleErrors.length > 0) {
      throw new Error(`Uncaught browser page errors: ${consoleErrors.join(' | ')}`);
    }
  } finally {
    await browser.close();
  }
}

await assertBackendAndAiHealth();
await runBrowserChecks();
console.log('Stage 6 CI Playwright & observability smoke verification PASSED across all 5 portals + Public Vision.');
