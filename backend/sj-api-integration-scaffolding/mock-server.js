'use strict';

const http = require('node:http');
const { URL } = require('node:url');

const FIXTURE_PROVIDER = 'sj-maintenance-test-fixture';
const VIN_PATTERN = /^[A-HJ-NPR-Z0-9]{17}$/;

function fixtureMeta(dataset) {
  return {
    synthetic: true,
    provider: FIXTURE_PROVIDER,
    dataset,
    notice: 'Synthetic test fixture only. This is not a response from NHTSA or EPA.',
  };
}

function normalizeVin(vin) {
  return typeof vin === 'string' ? vin.trim().toUpperCase() : '';
}

function getMockVINData(vin) {
  const normalizedVin = normalizeVin(vin);
  if (!VIN_PATTERN.test(normalizedVin)) {
    return {
      meta: fixtureMeta('vin-decoding'),
      error: { code: 'INVALID_VIN', message: 'A 17-character VIN is required.' },
    };
  }

  return {
    meta: fixtureMeta('vin-decoding'),
    vin: normalizedVin,
    decoded: {
      make: 'TEST',
      model: 'Synthetic fixture vehicle',
      modelYear: '2000',
    },
  };
}

function getMockRecall(vin) {
  const normalizedVin = normalizeVin(vin);
  if (!VIN_PATTERN.test(normalizedVin)) {
    return {
      meta: fixtureMeta('recalls'),
      error: { code: 'INVALID_VIN', message: 'A 17-character VIN is required.' },
    };
  }

  return {
    meta: fixtureMeta('recalls'),
    vin: normalizedVin,
    count: 0,
    results: [],
  };
}

function getMockFuelEconomy(make, model) {
  const normalizedMake = typeof make === 'string' ? make.trim() : '';
  const normalizedModel = typeof model === 'string' ? model.trim() : '';
  if (!normalizedMake || !normalizedModel || normalizedMake.length > 100 || normalizedModel.length > 100) {
    return {
      meta: fixtureMeta('fuel-economy'),
      error: { code: 'INVALID_QUERY', message: 'Make and model are required (maximum 100 characters each).' },
    };
  }

  return {
    meta: fixtureMeta('fuel-economy'),
    make: normalizedMake,
    model: normalizedModel,
    records: [],
  };
}

function sendJson(response, statusCode, payload, extraHeaders = {}) {
  response.writeHead(statusCode, {
    'content-type': 'application/json; charset=utf-8',
    'cache-control': 'no-store',
    'x-sj-fixture': 'true',
    ...extraHeaders,
  });
  response.end(JSON.stringify(payload));
}

function createMockServer() {
  return http.createServer((request, response) => {
    let requestUrl;
    try {
      requestUrl = new URL(request.url || '/', 'http://127.0.0.1');
    } catch {
      sendJson(response, 400, { error: { code: 'INVALID_URL', message: 'Request URL is invalid.' } });
      return;
    }

    if (request.method !== 'GET') {
      sendJson(response, 405, { error: { code: 'METHOD_NOT_ALLOWED', message: 'Only GET is supported.' } }, { allow: 'GET' });
      return;
    }

    const pathname = requestUrl.pathname;
    const vin = requestUrl.searchParams.get('vin');

    if (pathname === '/vPIC' || pathname === '/nhtsa/vPIC') {
      const result = getMockVINData(vin);
      sendJson(response, result.error ? 400 : 200, result);
      return;
    }

    if (pathname === '/recalls' || pathname === '/nhtsa/recalls') {
      const result = getMockRecall(vin);
      sendJson(response, result.error ? 400 : 200, result);
      return;
    }

    if (pathname === '/fuel-economy' || pathname === '/epa/fuel-economy') {
      const result = getMockFuelEconomy(
        requestUrl.searchParams.get('make'),
        requestUrl.searchParams.get('model'),
      );
      sendJson(response, result.error ? 400 : 200, result);
      return;
    }

    sendJson(response, 404, { error: { code: 'NOT_FOUND', message: 'Fixture endpoint not found.' } });
  });
}

if (require.main === module) {
  const port = Number(process.env.MOCK_SERVER_PORT || 3456);
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    process.stderr.write('MOCK_SERVER_PORT must be an integer between 1 and 65535.\n');
    process.exitCode = 1;
  } else {
    const server = createMockServer();
    server.listen(port, '127.0.0.1', () => {
      process.stdout.write(`SJ synthetic test fixture listening on http://127.0.0.1:${port}\n`);
    });
    server.on('error', (error) => {
      process.stderr.write(`Unable to start the synthetic fixture: ${error.message}\n`);
      process.exitCode = 1;
    });
  }
}

module.exports = {
  FIXTURE_PROVIDER,
  createMockServer,
  getMockVINData,
  getMockRecall,
  getMockFuelEconomy,
};
