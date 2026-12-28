import assert from 'node:assert/strict';
import { test } from 'node:test';

const enabled = process.env.SJ_LIVE_API_TESTS === '1';
const timeout = 20_000;

async function getJson(url) {
  const response = await fetch(url, {
    headers: { accept: 'application/json' },
    signal: AbortSignal.timeout(timeout),
  });
  if (!response.ok) {
    throw new Error(`NHTSA returned HTTP ${response.status} for ${new URL(url).pathname}`);
  }
  return response.json();
}

test('LIVE NHTSA vPIC partial-VIN decode returns a Results array', { skip: !enabled }, async () => {
  const url = new URL('https://vpic.nhtsa.dot.gov/api/vehicles/DecodeVinValuesExtended/5UXWX7C5*BA');
  url.searchParams.set('format', 'json');
  url.searchParams.set('modelyear', '2011');
  const payload = await getJson(url);
  assert.ok(Array.isArray(payload.Results), 'vPIC payload must include Results[]');
  assert.ok(payload.Results.length > 0, 'vPIC must return at least one decode row');
});

test('LIVE NHTSA recalls-by-vehicle endpoint returns a Results array', { skip: !enabled }, async () => {
  const url = new URL('https://api.nhtsa.gov/recalls/recallsByVehicle');
  url.search = new URLSearchParams({ make: 'acura', model: 'rdx', modelYear: '2012' }).toString();
  const payload = await getJson(url);
  assert.ok(Array.isArray(payload.results), 'NHTSA recall payload must include results[]');
  assert.ok(Number.isInteger(payload.Count ?? payload.count), 'NHTSA recall payload must include a count');
});

test('LIVE NHTSA complaints-by-vehicle endpoint returns aggregate model-year results', { skip: !enabled }, async () => {
  const url = new URL('https://api.nhtsa.gov/complaints/complaintsByVehicle');
  url.search = new URLSearchParams({ make: 'acura', model: 'rdx', modelYear: '2012' }).toString();
  const payload = await getJson(url);
  assert.ok(Array.isArray(payload.results), 'NHTSA complaints payload must include results[]');
  assert.ok(Number.isInteger(payload.count), 'NHTSA complaints payload must include count');
});
