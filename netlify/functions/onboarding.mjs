/* The client onboarding link: saves a client's answers and photos in Netlify Blobs, and hands them to Kranbery HQ.

   Clients   send the private code from their link in the "x-link" header. It opens that client's record and no other.
   HQ        sends its key in the "x-key" header. Only the key's SHA-256 is in this file, because the repository is public.
   Storage   setup/<id>            what HQ set (business name, website), written by HQ only
             answers/<id>          what the client typed or ticked, written by the client only
             photos/<id>/<code>/<name>   one blob per picture
             settings              the email address clients give access to
   <id> is the first half of the SHA-256 of the link's code, so nothing stored can be turned back into a working link. */
import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import { getStore } from "@netlify/blobs";

const KEY_HASH = process.env.ONBOARDING_KEY_HASH || "22e8f8c2f54fea345b2bb7c1530875ad46686d6949d193e8fa3973bbf8ba7f2b";
const MAX_JSON = 100_000, MAX_PHOTO = 4_400_000, MAX_PHOTOS = 60;
const ACCOUNTS = ["gbp", "gsc", "ga", "ads", "facebook", "website"];
const CODE = /^[A-Za-z0-9_-]{22,64}$/, ID = /^[a-f0-9]{32}$/;

const sha = (s) => createHash("sha256").update(s).digest("hex");
const json = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json", "cache-control": "no-store" } });
const fail = (status, error) => json({ error }, status);
const now = () => new Date().toISOString();
const text = (v, max) => (typeof v === "string" ? v.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, "").slice(0, max) : undefined);

// Keeps only plain words, yes/no values, and short lists or groups of them.
function clean(v, depth = 0) {
  if (typeof v === "string") return text(v, 4000);
  if (typeof v === "boolean" || v === null) return v;
  if (depth > 3 || typeof v !== "object") return undefined;
  if (Array.isArray(v)) return v.slice(0, 40).map((x) => clean(x, depth + 1)).filter((x) => x !== undefined);
  const out = {};
  for (const [k, x] of Object.entries(v).slice(0, 60)) {
    if (!/^[a-z][a-z0-9_]{0,30}$/i.test(k)) continue;
    const c = clean(x, depth + 1);
    if (c !== undefined) out[k] = c;
  }
  return out;
}

// The file's own first bytes decide what it is. An SVG or a web page is refused, because it could run code when opened.
function pictureType(b) {
  const at = (i, n) => b.subarray(i, i + n).toString("latin1");
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return "image/jpeg";
  if (at(0, 8) === "\x89PNG\r\n\x1a\n") return "image/png";
  if (at(0, 4) === "RIFF" && at(8, 4) === "WEBP") return "image/webp";
  if (at(0, 4) === "GIF8") return "image/gif";
  if (at(4, 4) === "ftyp" && /^(heic|heix|hevc|mif1|msf1|heif)$/.test(at(8, 4))) return "image/heic";
  return "";
}

async function body(req, max) {
  if (+(req.headers.get("content-length") || 0) > max) return null;
  const b = Buffer.from(await req.arrayBuffer());
  return b.length > max ? null : b;
}
async function readJson(req) {
  const b = await body(req, MAX_JSON);
  try { const v = JSON.parse(b); return v && typeof v === "object" && !Array.isArray(v) ? v : null; } catch { return null; }
}

const photoOf = (key) => { const [, id, code, name] = key.split("/"); return { id: `${id}${code}`, name: decodeURIComponent(name) }; };
const photosOf = async (store, id) => (await store.list({ prefix: `photos/${id}/` })).blobs.map((b) => photoOf(b.key));

// Two saves can arrive together, so each one starts from the newest copy and tries again if that copy changed.
async function change(store, key, fn) {
  for (let i = 0; i < 6; i++) {
    const was = await store.getWithMetadata(key, { type: "json" });
    const next = fn(was ? was.data : {});
    const done = await store.setJSON(key, next, was ? { onlyIfMatch: was.etag } : { onlyIfNew: true });
    if (done.modified) return next;
    await new Promise((r) => setTimeout(r, 40 * (i + 1)));
  }
  throw new Error("busy");
}

async function client(req, store, path) {
  const code = req.headers.get("x-link") || "";
  if (!CODE.test(code)) return fail(404, "link");
  const id = sha(code).slice(0, 32), setup = await store.get(`setup/${id}`, { type: "json" });
  if (!setup) return fail(404, "link");

  if (path === "" && req.method === "GET") {
    const [settings, answers, photos] = await Promise.all([store.get("settings", { type: "json" }), store.get(`answers/${id}`, { type: "json" }), photosOf(store, id)]);
    if (!answers?.opened) await change(store, `answers/${id}`, (a) => ({ ...a, opened: a.opened || now() }));
    return json({ business: setup.business, website: setup.website || "", email: settings?.email || "", connected: setup.connected || [], accounts: answers?.accounts || {}, basics: answers?.basics || {}, sent: answers?.sent || "", photos });
  }
  if (path === "" && req.method === "PUT") {
    const b = await readJson(req);
    if (!b) return fail(400, "body");
    const saved = await change(store, `answers/${id}`, (a) => {
      const next = { ...a, accounts: { ...a.accounts }, basics: { ...a.basics }, saved: now() };
      for (const k of ACCOUNTS) if (b.accounts?.[k]) next.accounts[k] = { ...next.accounts[k], ...clean(b.accounts[k]) };
      if (b.basics) Object.assign(next.basics, clean(b.basics));
      if (b.sent === true) next.sent = now();
      return JSON.stringify(next).length > MAX_JSON ? a : next;
    });
    return json({ saved: saved.saved, sent: saved.sent || "" });
  }
  if (path === "photos" && req.method === "POST") {
    if ((await photosOf(store, id)).length >= MAX_PHOTOS) return fail(409, "full");
    const b = await body(req, MAX_PHOTO);
    if (!b) return fail(413, "large");
    const type = pictureType(b);
    if (!type) return fail(415, "type");
    let name = "photo";
    try { name = decodeURIComponent(req.headers.get("x-name") || "photo"); } catch { /* keep the plain name */ }
    name = (text(name, 40).replace(/[^\p{L}\p{N} ._()-]/gu, "").trim() || "photo").replace(/^\.+/, "");
    const key = `photos/${id}/${randomBytes(16).toString("hex")}/${encodeURIComponent(name)}`;
    await store.set(key, b, { metadata: { type } });
    return json(photoOf(key));
  }
  if (path.startsWith("photos/") && req.method === "DELETE") {
    const code2 = path.slice(7);
    if (!/^[a-f0-9]{64}$/.test(code2) || !code2.startsWith(id)) return fail(404, "photo");
    for (const x of (await store.list({ prefix: `photos/${id}/${code2.slice(32)}/` })).blobs) await store.delete(x.key);
    return json({ ok: true });
  }
  return fail(405, "method");
}

// A picture's address holds a random 128-bit code, so it opens only for someone who was given it.
async function picture(store, code) {
  const { blobs } = await store.list({ prefix: `photos/${code.slice(0, 32)}/${code.slice(32)}/` });
  const found = blobs[0] && (await store.getWithMetadata(blobs[0].key, { type: "arrayBuffer" }));
  if (!found) return fail(404, "photo");
  return new Response(found.data, { headers: { "content-type": found.metadata.type, "content-disposition": `inline; filename*=UTF-8''${blobs[0].key.split("/")[3]}`, "x-content-type-options": "nosniff", "content-security-policy": "default-src 'none'; sandbox", "cache-control": "private, max-age=3600", "x-robots-tag": "noindex" } });
}

async function hq(req, store) {
  const given = Buffer.from(sha(req.headers.get("x-key") || ""), "hex"), want = Buffer.from(KEY_HASH, "hex");
  if (want.length !== given.length || !timingSafeEqual(given, want)) return fail(403, "key");
  const b = await readJson(req);
  if (!b) return fail(400, "body");
  if (b.do !== "list" && b.do !== "settings" && !ID.test(b.id || "")) return fail(400, "id");
  if (b.do === "settings") {
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(b.email || "")) return fail(400, "email");
    await store.setJSON("settings", { email: text(b.email, 120) });
    return json({ ok: true });
  }
  if (b.do === "save") {
    const business = text(b.business, 80)?.trim();
    if (!business) return fail(400, "business");
    await change(store, `setup/${b.id}`, (was) => ({ created: now(), ...was, business, website: text(b.website, 200) || "", connected: ACCOUNTS.filter((k) => (b.connected || []).includes(k)) }));
    return json({ ok: true });
  }
  if (b.do === "remove") {
    await store.delete(`setup/${b.id}`);
    await store.delete(`answers/${b.id}`);
    for (const x of (await store.list({ prefix: `photos/${b.id}/` })).blobs) await store.delete(x.key);
    return json({ ok: true });
  }
  if (b.do === "list") {
    const ids = (await store.list({ prefix: "setup/" })).blobs.map((x) => x.key.slice(6));
    const clients = await Promise.all(ids.map(async (id) => {
      const [setup, answers, photos] = await Promise.all([store.get(`setup/${id}`, { type: "json" }), store.get(`answers/${id}`, { type: "json" }), photosOf(store, id)]);
      return { id, ...setup, answers: answers || {}, photos };
    }));
    return json({ settings: (await store.get("settings", { type: "json" })) || {}, clients });
  }
  return fail(400, "do");
}

export default async function handler(req) {
  const store = getStore({ name: "onboarding", consistency: "strong" });
  const path = new URL(req.url).pathname.replace(/^\/api\/onboarding\/?/, "").replace(/\/$/, "");
  try {
    if (path === "hq") return req.method === "POST" ? await hq(req, store) : fail(405, "method");
    if (/^photos\/[a-f0-9]{64}$/.test(path) && req.method === "GET") return await picture(store, path.slice(7));
    return await client(req, store, path);
  } catch (e) {
    console.error("onboarding", e.message);
    return fail(e.message === "busy" ? 409 : 500, "server");
  }
}

export const config = { path: ["/api/onboarding", "/api/onboarding/*"] };
