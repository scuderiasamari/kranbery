/* The site and the onboarding function on this computer, with pretend storage. Nothing here touches the live site.
   node tests/serve.mjs   then open http://localhost:3000/onboarding#<the code it prints> */
import { createHash } from "node:crypto";
import { mkdtempSync } from "node:fs";
import { readFile } from "node:fs/promises";
import http from "node:http";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { BlobsServer } from "@netlify/blobs/server";

export const KEY = "local-key", CODE = "local-client-code-000000";
export const idOf = (code) => createHash("sha256").update(code).digest("hex").slice(0, 32);
process.env.ONBOARDING_KEY_HASH = createHash("sha256").update(KEY).digest("hex");
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const TYPES = { ".html": "text/html", ".svg": "image/svg+xml", ".js": "text/javascript", ".mp4": "video/mp4" };

// Netlify checks and writes a conditional save in one step. The local copy does them apart, so here writes take turns.
let turn = Promise.resolve();
const put = BlobsServer.prototype.put;
BlobsServer.prototype.put = function (...a) { return (turn = turn.catch(() => {}).then(() => put.apply(this, a))); };

export async function start(port = 0) {
  const blobs = new BlobsServer({ directory: mkdtempSync(path.join(tmpdir(), "onboarding-")), token: "t" });
  const at = await blobs.start(), edgeURL = `http://localhost:${at.port}`;
  process.env.NETLIFY_BLOBS_CONTEXT = Buffer.from(JSON.stringify({ edgeURL, uncachedEdgeURL: edgeURL, token: "t", siteID: "local" })).toString("base64");
  const { default: handler } = await import("../netlify/functions/onboarding.mjs");
  const server = http.createServer(async (req, res) => {
    const url = new URL(req.url, "http://localhost");
    if (url.pathname.startsWith("/api/onboarding")) {
      const parts = [];
      for await (const p of req) parts.push(p);
      const out = await handler(new Request(url, { method: req.method, headers: req.headers, body: /GET|HEAD/.test(req.method) ? undefined : Buffer.concat(parts) }));
      res.writeHead(out.status, Object.fromEntries(out.headers));
      return res.end(Buffer.from(await out.arrayBuffer()));
    }
    const file = path.join(root, path.normalize(url.pathname === "/" ? "/index" : url.pathname));
    for (const f of [file, file + ".html"]) {
      try { const b = await readFile(f); res.writeHead(200, { "content-type": TYPES[path.extname(f)] || "application/octet-stream" }); return res.end(b); } catch { /* try the next name */ }
    }
    res.writeHead(404); res.end("Not found");
  });
  await new Promise((r) => server.listen(port, r));
  const base = `http://localhost:${server.address().port}`;
  const hq = (body, key = KEY) => fetch(`${base}/api/onboarding/hq`, { method: "POST", headers: { "x-key": key }, body: JSON.stringify(body) });
  return { base, hq, stop: async () => { server.close(); server.closeAllConnections(); await blobs.stop(); } };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const s = await start(3000);
  await s.hq({ do: "settings", email: "access@example.com" });
  await s.hq({ do: "save", id: idOf(CODE), business: "Example Clinic", website: "example.com" });
  console.log(`${s.base}/onboarding#${CODE}`);
}
