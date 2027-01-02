import assert from "node:assert/strict";

const origin = new URL(process.argv[2]);
assert(origin.protocol === "https:" && origin.href === origin.origin + "/",
    "Supply only the HTTPS origin of the staging site");

async function get(path, type) {
    const url = new URL(path, origin);
    assert.equal(url.origin, origin.origin);
    const response = await fetch(url, { redirect: "error", signal: AbortSignal.timeout(10000) });
    assert.equal(response.status, 200, path + " returned " + response.status);
    assert.match(response.headers.get("content-type") ?? "", type);
    return response;
}

const ready = await (await get("/health/ready", /application\/json/)).json();
assert.equal(ready.ready, true);
const config = await (await get("/api/auth/config", /application\/json/)).json();
assert.equal(config.origin, origin.origin);
assert.equal(config.localMail, false);
const page = await get("/", /text\/html/);
assert.match(page.headers.get("strict-transport-security") ?? "", /max-age=31536000\b/);
assert.match(page.headers.get("content-security-policy") ?? "", /frame-ancestors 'none'/);
const script = (await page.text()).match(/<script\b[^>]*\bsrc="([^"]+\.js)"/i);
assert(script, "Dashboard script missing");
const bundle = await get(script[1], /javascript/);
assert((await bundle.text()).length > 0, "Empty dashboard script");
console.log("Release HTTP checks passed for", origin.origin);
