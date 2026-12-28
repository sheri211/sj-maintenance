const server = http.createServer(async (req, res) => { res.writeHead(200); res.end(JSON.stringify(getMockVINData(req.url))); });module.exports = { server };
