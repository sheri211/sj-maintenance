import assert from 'node:assert/strict';
import { test } from 'node:test';

const enabled = process.env.SJ_LIVE_API_TESTS === '1';
const timeout = 20_000;

async function getJson(url) {
  const retryableStatuses = new Set([408, 429, 500, 502, 503, 504]);
  let lastError;

  for (let attempt = 0; attempt < 2; attempt += 1) {
    let response;
    try {
      response = await fetch(url, {
        headers: { accept: 'application/json' },
        signal: AbortSignal.timeout(timeout),
      });
    } catch (error) {
      lastError = error;
      if (attempt === 1) break;
      await new Promise((resolve) => setTimeout(resolve, 1000));
      continue;
    }

    if (!response.ok) {
      const error = new Error(`NHTSA returned HTTP ${response.status} for ${new URL(url).pathname}`);
      lastError = error;
      if (!retryableStatuses.has(response.status) || attempt === 1) throw error;
      const retryAfterSeconds = Number(response.headers.get('retry-after'));
      const delayMs = Number.isFinite(retryAfterSeconds) && retryAfterSeconds > 0
        ? Math.min(retryAfterSeconds, 5) * 1000
        : 1000;
      await new Promise((resolve) => setTimeout(resolve, delayMs));
      continue;
    }

    return response.json();
  }

  throw new Error(`NHTSA request failed after one retry: ${lastError?.message || 'unknown network error'}`);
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
