// The onboarding function against pretend storage: who can read what, what is refused, and saves that arrive together.
import assert from "node:assert/strict";
import { CODE, idOf, start } from "./serve.mjs";

const s = await start(), other = "other-client-code-111111", api = `${s.base}/api/onboarding`;
const as = (code, path = "", init = {}) => fetch(api + path, { ...init, headers: { "x-link": code, ...init.headers } });
const put = (code, body) => as(code, "", { method: "PUT", body: JSON.stringify(body) });
const PNG = Buffer.concat([Buffer.from("\x89PNG\r\n\x1a\n", "latin1"), Buffer.alloc(50)]);
const send = (code, b, name = "a.png") => as(code, "/photos", { method: "POST", headers: { "x-name": encodeURIComponent(name) }, body: b });

assert.equal((await s.hq({ do: "list" }, "wrong")).status, 403, "wrong key");
assert.equal((await s.hq({ do: "list" }, "")).status, 403, "no key");
assert.equal((await as(CODE)).status, 404, "a code HQ never made");
assert.equal((await as("")).status, 404, "no code");
assert.equal((await s.hq({ do: "settings", email: "nope" })).status, 400);
await s.hq({ do: "settings", email: "access@example.com" });
await s.hq({ do: "save", id: idOf(CODE), business: "First Clinic", website: "first.com" });
await s.hq({ do: "save", id: idOf(other), business: "Second Firm" });

let r = await (await as(CODE)).json();
assert.deepEqual([r.business, r.email, r.sent, r.photos], ["First Clinic", "access@example.com", "", []]);
await put(CODE, { accounts: { gbp: { has: true }, evil: { has: true } }, basics: { phone: "555", __proto__: { x: 1 }, hours: [{ day: "Mon", open: "9:00" }] }, business: "Hacked", connected: ["gbp"] });
r = await (await as(CODE)).json();
assert.deepEqual([r.business, r.connected, r.accounts, r.basics.phone, r.basics.hours[0].open], ["First Clinic", [], { gbp: { has: true } }, "555", "9:00"], "a client can't change what HQ set");
assert.deepEqual((await (await as(other)).json()).basics, {}, "the other client sees nothing");

const together = await Promise.all(["services", "areas", "notes", "email"].map((k) => put(CODE, { basics: { [k]: k } })));
assert.ok(together.every((x) => x.ok), "saves together");
r = await (await as(CODE)).json();
assert.deepEqual(["services", "areas", "notes", "email", "phone"].map((k) => r.basics[k]), ["services", "areas", "notes", "email", "555"], "nothing lost");
assert.equal((await as(CODE, "", { method: "PUT", body: "x".repeat(200_000) })).status, 400, "too much text");
assert.equal((await as(CODE, "", { method: "PUT", body: "[]" })).status, 400);

const p = await (await send(CODE, PNG, "../front <b>.png")).json();
assert.equal(p.name, "front b.png");
assert.equal((await send(CODE, Buffer.from("<svg onload=alert(1)>"), "x.png")).status, 415, "svg refused");
assert.equal((await send(CODE, Buffer.concat([PNG, Buffer.alloc(4_500_000)]))).status, 413, "too large");
assert.equal((await send("not-a-real-code-22222222", PNG)).status, 404);
const pic = await fetch(`${api}/photos/${p.id}`);
assert.deepEqual([pic.status, pic.headers.get("content-type"), pic.headers.get("x-content-type-options")], [200, "image/png", "nosniff"]);
assert.ok(Buffer.from(await pic.arrayBuffer()).equals(PNG), "the picture comes back whole");
assert.equal((await fetch(`${api}/photos/${idOf(CODE)}${"0".repeat(32)}`)).status, 404, "guessed picture");
assert.equal((await as(other, `/photos/${p.id}`, { method: "DELETE" })).status, 404, "another client can't delete it");

assert.ok((await put(CODE, { sent: true })).ok);
let list = await (await s.hq({ do: "list" })).json();
const first = list.clients.find((c) => c.business === "First Clinic");
assert.ok(first.answers.sent && first.answers.opened && first.photos.length === 1 && list.clients.length === 2);
assert.ok(!JSON.stringify(list).includes(CODE), "the code is never stored");
await s.hq({ do: "save", id: idOf(CODE), business: "First Clinic", connected: ["gbp", "bad"] });
assert.deepEqual((await (await as(CODE)).json()).connected, ["gbp"]);
assert.ok((await as(CODE, `/photos/${p.id}`, { method: "DELETE" })).ok);
assert.equal((await fetch(`${api}/photos/${p.id}`)).status, 404);
await send(CODE, PNG);
await s.hq({ do: "remove", id: idOf(CODE) });
assert.equal((await as(CODE)).status, 404, "a removed link stops working");
list = await (await s.hq({ do: "list" })).json();
assert.equal(list.clients.length, 1);
console.log("onboarding function: all checks passed");
await s.stop();
process.exit(0);
