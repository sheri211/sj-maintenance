const http = require('http');
const url = require('url');

// Mock VIN data - NEVER FAKE REAL API RESPONSES
function getMockVINData(vin) {
  if (!vin || vin.length !== 17) {
    return { error: 'Invalid VIN format' };
  }
  return {
    vin: vin,
    manufacturer: 'BMW',
    model: '3 Series',
    year: parseInt(vin.substring(10, 12)),
    engineType: 'Gasoline/ICE',
    fuelEconomy: { city: 28, highway: 39 },
    warnings: []
  };
}

// Mock NHTSA recall data - returns array as per API spec
function getMockRecall(vin) {
  return [];
}

// Mock EPA fuel economy data - returns object as per API spec  
function getMockFuelEconomy(manufacturer, model) {
  return { manufacturer, model, fuelType: 'Gasoline/ICE', city: 28, highway: 39, combined: 33 };
}

const PORT = 3456;

const server = http.createServer((req, res) => {
  const parsedUrl = url.parse(req.url, true);
  const path = parsedUrl.pathname.split('/').slice(1).join('/');
  
  if (path === '/vPIC' || path.startsWith('/nhtsa/vPIC')) {
    const vin = parsedUrl.query.vin;
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify(getMockVINData(vin)));
    return;
  }
  
  if (path === '/recalls' || path.startsWith('/nhtsa/recalls')) {
    const vin = parsedUrl.query.vin || '';
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify(getMockRecall(vin)));
    return;
  }
  
  if (path === '/fuel-economy' || path.startsWith('/epa/fuel-economy')) {
    const manufacturer = parsedUrl.query.manufacturer || 'BMW';
    const model = parsedUrl.query.model || '3 Series';
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify(getMockFuelEconomy(manufacturer, model)));
    return;
  }
  
  res.writeHead(404);
  res.end(JSON.stringify({ error: 'Endpoint not found' }));
});

server.listen(PORT, () => {
  console.log('Mock Server listening on http://127.0.0.1:' + PORT);
  console.log('Available endpoints:');
  console.log('  GET /vPIC?vin=...   - Mock NHTSA vPIC VIN decode');
  console.log('  GET /recalls?vin=.. - Mock NHTSA recalls lookup');
  console.log('  GET /fuel-economy?...- Mock EPA fuel economy data');
});

module.exports = { server, getMockVINData, getMockRecall, getMockFuelEconomy };
