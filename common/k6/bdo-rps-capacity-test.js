import http from 'k6/http';
import { check, sleep } from 'k6';

const BASE = __ENV.K6_BASE_URL || 'http://localhost:3001';
const RPS = Number(__ENV.K6_RPS || 20);
const DURATION = __ENV.K6_DURATION || '20s';

export const options = {
  scenarios: {
    constant_request_rate: {
      executor: 'constant-arrival-rate',
      rate: RPS,
      timeUnit: '1s',
      duration: DURATION,
      preAllocatedVUs: 10,
      maxVUs: 50
    }
  },
  thresholds: {
    http_req_failed: ['rate<0.05'],
    http_req_duration: ['p(95)<500']
  }
};

export default function () {
  const response = http.get(`${BASE}/api/drives`);
  check(response, { 'drive list is 200': (r) => r.status === 200 });
  sleep(0.1);
}
