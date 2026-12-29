'use strict';

const assert = require('node:assert/strict');
const { after, before, test } = require('node:test');
const {
  FIXTURE_PROVIDER,
  createMockServer,
  getMockVINData,
  getMockRecall,
  getMockFuelEconomy,
} = require('../backend/sj-api-integration-scaffolding/mock-server');

const VALID_VIN = '1G1YY27G835042596';
const server = createMockServer();
let baseUrl;

assert.equal(server.listening, false, 'Creating/importing the mock server must not start a listener');

before(async () => {
  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', () => {
      server.off('error', reject);
      const address = server.address();
      baseUrl = `http://127.0.0.1:${address.port}`;
      resolve();
    });
  });
});

after(async () => {
  if (!server.listening) return;
  await new Promise((resolve, reject) => {
    server.close((error) => (error ? reject(error) : resolve()));
  });
});

async function get(path) {
  const response = await fetch(`${baseUrl}${path}`, { signal: AbortSignal.timeout(3000) });
  const body = await response.json();
  return { response, body };
}

test('VIN fixture is explicitly synthetic and contains no asserted real vehicle identity', () => {
  const result = getMockVINData(VALID_VIN);
  assert.equal(result.meta.synthetic, true);
  assert.equal(result.meta.provider, FIXTURE_PROVIDER);
  assert.match(result.meta.notice, /not a response from NHTSA or EPA/i);
  assert.equal(result.vin, VALID_VIN);
  assert.equal(result.decoded.make, 'TEST');
});

test('invalid VIN is rejected by the fixture functions', () => {
  const result = getMockVINData('INVALID!');
  assert.equal(result.error.code, 'INVALID_VIN');
  assert.equal(result.meta.synthetic, true);
  assert.equal(getMockRecall('INVALID').error.code, 'INVALID_VIN');
});

test('fuel-economy fixture requires make and model and provides no fabricated measurements', () => {
  assert.equal(getMockFuelEconomy('', 'Model').error.code, 'INVALID_QUERY');
  const result = getMockFuelEconomy('Example Make', 'Example Model');
  assert.equal(result.meta.synthetic, true);
  assert.deepEqual(result.records, []);
  assert.equal(Object.hasOwn(result, 'city'), false);
});

test('GET /vPIC returns a JSON fixture with explicit synthetic provenance', async () => {
  const { response, body } = await get(`/vPIC?vin=${VALID_VIN}`);
  assert.equal(response.status, 200);
  assert.ok(response.headers.get('content-type').includes('application/json'));
  assert.equal(response.headers.get('x-sj-fixture'), 'true');
  assert.equal(body.meta.provider, FIXTURE_PROVIDER);
  assert.equal(body.vin, VALID_VIN);
});

test('GET /vPIC rejects malformed VIN with HTTP 400', async () => {
  const { response, body } = await get('/vPIC?vin=INVALID');
  assert.equal(response.status, 400);
  assert.equal(body.error.code, 'INVALID_VIN');
});

test('GET /recalls returns a clearly marked fixture, not a real no-recall determination', async () => {
  const { response, body } = await get(`/recalls?vin=${VALID_VIN}`);
  assert.equal(response.status, 200);
  assert.equal(body.meta.synthetic, true);
  assert.equal(body.count, 0);
  assert.deepEqual(body.results, []);
  assert.match(body.meta.notice, /Synthetic test fixture only/);
});

test('GET /fuel-economy returns fixture metadata and no invented MPG values', async () => {
  const { response, body } = await get('/fuel-economy?make=Example%20Make&model=Example%20Model');
  assert.equal(response.status, 200);
  assert.equal(body.meta.provider, FIXTURE_PROVIDER);
  assert.deepEqual(body.records, []);
  assert.equal(Object.hasOwn(body, 'city'), false);
});

test('GET /fuel-economy rejects incomplete query parameters', async () => {
  const { response, body } = await get('/fuel-economy?make=Example%20Make');
  assert.equal(response.status, 400);
  assert.equal(body.error.code, 'INVALID_QUERY');
});

test('unknown paths return a JSON 404 response', async () => {
  const { response, body } = await get('/not-a-provider');
  assert.equal(response.status, 404);
  assert.equal(body.error.code, 'NOT_FOUND');
});

test('non-GET methods return 405 and an Allow header', async () => {
  const response = await fetch(`${baseUrl}/vPIC`, {
    method: 'POST',
    body: '{}',
    headers: { 'content-type': 'application/json' },
    signal: AbortSignal.timeout(3000),
  });
  const body = await response.json();
  assert.equal(response.status, 405);
  assert.equal(response.headers.get('allow'), 'GET');
  assert.equal(body.error.code, 'METHOD_NOT_ALLOWED');
});
