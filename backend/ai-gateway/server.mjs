/* Self-hosted SJ AI gateway (Node 20+). Put it behind an HTTPS reverse proxy. */
import http from "node:http";
import { handle } from "../supabase/functions/sj-ai/handler.mjs";

const port = Number(process.env.PORT || 8787);
const host = process.env.HOST || "127.0.0.1";

http.createServer(async (req, res) => {
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > 64 * 1024) { res.writeHead(413); return res.end(); }
    chunks.push(chunk);
  }
  const request = new Request("http://gateway" + req.url, {
    method: req.method,
    headers: req.headers,
    body: ["GET", "HEAD"].includes(req.method) ? undefined : Buffer.concat(chunks),
  });
  const response = await handle(request, process.env);
  res.writeHead(response.status, Object.fromEntries(response.headers));
  res.end(Buffer.from(await response.arrayBuffer()));
}).listen(port, host, () => console.log(`SJ AI gateway on http://${host}:${port}`));
