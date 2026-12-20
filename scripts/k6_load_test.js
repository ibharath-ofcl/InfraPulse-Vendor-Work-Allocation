import http from 'k6/http';
import { check, sleep } from 'k6';

export const options = {
  stages: [
    { duration: '15s', target: 10 },
    { duration: '30s', target: 25 },
    { duration: '15s', target: 0 },
  ],
  thresholds: {
    http_req_failed: ['rate<0.01'],
    http_req_duration: ['p(95)<500'],
  },
};

const BASE_URL = __ENV.BASE_URL || 'http://127.0.0.1:8080';
const ADMIN_EMAIL = __ENV.ADMIN_EMAIL || 'admin@infrapulse.gov.in';
const ADMIN_PASSWORD = __ENV.ADMIN_PASSWORD || 'Admin@InfraPulse2025!';

export function setup() {
  const res = http.post(
    `${BASE_URL}/api/auth/login`,
    JSON.stringify({ email: ADMIN_EMAIL, password: ADMIN_PASSWORD }),
    { headers: { 'Content-Type': 'application/json' } }
  );
  check(res, { 'login succeeded': (r) => r.status === 200 });
  return { token: res.json('data.accessToken') };
}

export default function (data) {
  const authHeaders = {
    headers: {
      Authorization: `Bearer ${data.token}`,
      'Content-Type': 'application/json',
    },
  };

  const pubRes = http.get(`${BASE_URL}/api/public/v1/projects`);
  check(pubRes, { 'public projects 200': (r) => r.status === 200 });

  const ccRes = http.get(`${BASE_URL}/api/v1/command-center/overview`, authHeaders);
  check(ccRes, { 'command center 200': (r) => r.status === 200 });

  const bidRes = http.get(`${BASE_URL}/api/v1/smartbid/tenders`, authHeaders);
  check(bidRes, { 'smartbid tenders 200': (r) => r.status === 200 });

  const notifRes = http.get(`${BASE_URL}/api/v1/notifications`, authHeaders);
  check(notifRes, { 'notifications 200': (r) => r.status === 200 });

  sleep(0.5);
}
