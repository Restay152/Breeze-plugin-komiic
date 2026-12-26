import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { test } from "node:test";
import { pluginConfig } from "breeze-plugin-kit";
import { installNodePolyfill } from "breeze-plugin-kit/node";

installNodePolyfill();
const require = createRequire(import.meta.url);
const bundle = require.resolve("../dist/breeze-plugin-komiic.bundle.cjs");
const imageUrl = "https://komiic.com/api/image/test-page";
const imageBytes = new Uint8Array([1, 2, 3]);

function imageResponse(status = 200) {
  return new Response(status === 200 ? imageBytes : null, { status });
}

async function loadPlugin(fetchHandler, token = "", account = "", password = "") {
  await pluginConfig.save("auth.token", token);
  await pluginConfig.save("auth.account", account);
  await pluginConfig.save("auth.password", password);
  globalThis.fetch = (input, init) => fetchHandler(new Request(input, init));
  delete require.cache[bundle];
  return require(bundle).default;
}

test("saved login authenticates 80 sequential page requests", async () => {
  let count = 0;
  const plugin = await loadPlugin((request) => {
    count += 1;
    assert.equal(request.headers.get("cookie"), "komiic-access-token=stored-token");
    assert.equal(request.headers.get("authorization"), "Bearer stored-token");
    assert.equal(request.headers.get("x-komiic-skip-auth"), null);
    return imageResponse();
  }, "stored-token");

  for (let page = 1; page <= 80; page++) {
    const result = await plugin.fetchImageBytes({ url: `${imageUrl}-${page}` });
    assert.deepEqual(result, imageBytes);
  }
  assert.equal(count, 80);
});

test("external image hosts never receive Komiic credentials", async () => {
  const plugin = await loadPlugin((request) => {
    assert.equal(request.headers.get("cookie"), null);
    assert.equal(request.headers.get("authorization"), null);
    return imageResponse();
  }, "stored-token");

  await plugin.fetchImageBytes({ url: "https://example.org/api/image/page" });
});

test("a real 402 quota response is surfaced without another request", async () => {
  for (const token of ["", "stored-token"]) {
    let count = 0;
    const plugin = await loadPlugin(() => {
      count += 1;
      return imageResponse(402);
    }, token);
    await assert.rejects(
      plugin.fetchImageBytes({ url: imageUrl }),
      (error) => error.response.status === 402 && error.message.includes(token ? "账号" : "访客"),
    );
    assert.equal(count, 1);
  }
});

test("a missing token can be restored from the login response cookie", async () => {
  const requests = [];
  const plugin = await loadPlugin(
    (request) => {
      const path = new URL(request.url).pathname;
      requests.push(path);
      if (path === "/api/login") {
        assert.equal(request.headers.get("cookie"), null);
        return new Response("{}", {
          headers: {
            "Content-Type": "application/json",
            "Set-Cookie": "komiic-access-token=fresh-token; Path=/; Secure",
          },
        });
      }
      assert.equal(request.headers.get("cookie"), "komiic-access-token=fresh-token");
      return imageResponse();
    },
    "",
    "test@example.org",
    "test-password",
  );

  assert.deepEqual(await plugin.fetchImageBytes({ url: imageUrl }), imageBytes);
  assert.deepEqual(requests, ["/api/login", "/api/image/test-page"]);
});

test("a rejected token is renewed once after HTTP 401", async () => {
  const requests = [];
  const plugin = await loadPlugin(
    (request) => {
      const path = new URL(request.url).pathname;
      requests.push(path);
      if (path === "/api/login") {
        return Response.json({ token: "fresh-token" });
      }
      if (request.headers.get("cookie") === "komiic-access-token=old-token")
        return imageResponse(401);
      assert.equal(request.headers.get("cookie"), "komiic-access-token=fresh-token");
      return imageResponse();
    },
    "old-token",
    "test@example.org",
    "test-password",
  );

  assert.deepEqual(await plugin.fetchImageBytes({ url: imageUrl }), imageBytes);
  assert.deepEqual(requests, ["/api/image/test-page", "/api/login", "/api/image/test-page"]);
});

test("an expired JWT is renewed before requesting a page", async () => {
  const expiredToken = `header.${Buffer.from(JSON.stringify({ exp: 1 })).toString("base64url")}.signature`;
  const requests = [];
  const plugin = await loadPlugin(
    (request) => {
      const path = new URL(request.url).pathname;
      requests.push(path);
      if (path === "/api/login") return Response.json({ token: "fresh-token" });
      assert.equal(request.headers.get("cookie"), "komiic-access-token=fresh-token");
      return imageResponse();
    },
    expiredToken,
    "test@example.org",
    "test-password",
  );

  assert.deepEqual(await plugin.fetchImageBytes({ url: imageUrl }), imageBytes);
  assert.deepEqual(requests, ["/api/login", "/api/image/test-page"]);
});
