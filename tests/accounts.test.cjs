// Run with npm run test:auth against a disposable localhost MongoDB.
// Provider requests are intercepted here, never in production code.
const test = require("node:test");
const assert = require("node:assert/strict");
const { randomUUID } = require("node:crypto");
const { MongoClient } = require("mongodb");
const { endpoint } = require("../lib/server/auth.ts");
const { database } = require("../lib/server/accounts.ts");
const { digest } = require("../lib/server/providers.ts");
const origin = "http://localhost:3000";
const port = Number(process.env.TEST_MONGO_PORT || 27017);
assert(Number.isInteger(port) && port > 0 && port < 65536);
const uuid = randomUUID();
const legacy = uuid.replaceAll("-", "").toUpperCase();
const tokenData = { uuid, revision: 0, replace: true };
const uri =
  "mongodb://127.0.0.1:" +
  port +
  "/auth_test_" +
  randomUUID().replaceAll("-", "");
Object.assign(process.env, {
  MONGO_URI: uri,
  MICROSOFT_CLIENT_ID: "fake",
  MICROSOFT_CLIENT_SECRET: "fake",
  MICROSOFT_REDIRECT_URI: origin + "/api/auth/microsoft/callback",
  NEXT_PUBLIC_TWITCH_CLIENT_ID: "fake",
  TWITCH_SECRET: "fake",
  NEXT_PUBLIC_REDIRECT_URL: origin + "/api/twitch/oauth",
});

test("PaceMan account lifecycle", async (t) => {
  const client = new MongoClient(uri, { serverSelectionTimeoutMS: 2500 });
  await client.connect();
  const db = client.db();
  const users = db.collection("Users");
  const sessions = db.collection("Sessions");
  t.after(async () => {
    await db.dropDatabase();
    await client.close();
    await (await database()).client.close();
  });
  let owns = true;
  let twitchId = "123";
  const replies = {
    "/consumers/oauth2/v2.0/token": { access_token: "ms" },
    "/user/authenticate": { Token: "xbox" },
    "/xsts/authorize": {
      Token: "xsts",
      DisplayClaims: { xui: [{ uhs: "hash" }] },
    },
    "/authentication/login_with_xbox": { access_token: "mc" },
    "/minecraft/profile": { id: legacy, name: "Runner" },
    "/oauth2/token": { access_token: "twitch" },
  };
  t.mock.method(global, "fetch", async (url) => {
    const path = new URL(url).pathname;
    if (path === "/entitlements/mcstore")
      return Response.json({
        items: [{ name: owns ? "game_minecraft" : "game_minecraft_bedrock" }],
      });
    if (path === "/helix/users")
      return Response.json({ data: [{ id: twitchId, login: "runner" }] });
    return Response.json(replies[path]);
  });
  let cookies = {};
  async function call(
    action,
    body = {},
    query = {},
    requestOrigin = origin,
    jar = cookies,
  ) {
    const req = {
      method: ["session", "microsoft", "twitch"].includes(action)
        ? "GET"
        : "POST",
      headers: { origin: requestOrigin },
      body,
      query,
      cookies: { ...jar },
    };
    const res = {
      statusCode: 200,
      status(s) {
        this.statusCode = s;
        return this;
      },
      end() {},
      json(data) {
        this.data = data;
      },
      redirect(s, url) {
        this.url = url;
        this.statusCode = s;
      },
      setHeader(k, v) {
        if (k === "Set-Cookie")
          for (const item of [v].flat()) {
            const [key, value] = item.split(";")[0].split("=");
            jar[key] = value;
          }
      },
    };
    await endpoint(action)(req, res);
    return res;
  }
  async function start(provider, returnTo = "/aa") {
    const res = await call(provider === "microsoft" ? "login" : "connect", {
      returnTo,
      uuid,
    });
    const url = new URL(res.url);
    return { code: "fake", state: url.searchParams.get("state") };
  }
  async function login() {
    const res = await call("microsoft", {}, await start("microsoft"));
    assert.equal(res.url, "/aa?account=open");
  }
  await t.test(
    "reject invalid state, cancellation, replay, foreign origin and Bedrock-only accounts",
    async () => {
      assert.equal((await call("session")).data, null);
      assert.equal(
        (await call("login", {}, {}, "https://other.example")).statusCode,
        403,
      );
      const query = await start("microsoft", "//other.example");
      assert.match(
        (await call("microsoft", {}, { ...query, state: "invalid" })).url,
        /expired/,
      );
      assert.equal(
        (
          await call(
            "microsoft",
            {},
            { state: query.state, error: "access_denied" },
          )
        ).url,
        "/?account=cancelled",
      );
      assert.match((await call("microsoft", {}, query)).url, /expired/);
      owns = false;
      assert.match(
        (await call("microsoft", {}, await start("microsoft"))).url,
        /ownership/,
      );
      assert.equal(await sessions.countDocuments(), 0);
      owns = true;
    },
  );
  await t.test(
    "legacy UUID and token survive login, Twitch changes and logout",
    async () => {
      const old = {
        uuid: legacy,
        twitchId: "555",
        accessCode: "old-token",
        banned: false,
        alt: "999",
        daily: 12,
        weekly: 3,
        monthly: 1,
      };
      const { insertedId } = await users.insertOne({ ...old });
      await login();
      assert.deepEqual(await users.findOne({}), { _id: insertedId, ...old });
      const account = (await call("session")).data;
      assert.equal(account.hasToken, true);
      assert(!JSON.stringify(account).includes("old-token"));
      const q = await start("twitch");
      assert.match((await call("twitch", {}, q)).url, /open/);
      assert.deepEqual(await users.findOne({}), {
        _id: insertedId,
        ...old,
        twitchId,
        twitchName: "runner",
      });
      const saved = { ...cookies };
      await call("logout");
      assert.equal((await call("session", {}, {}, origin, saved)).data, null);
      assert.equal((await users.findOne({})).accessCode, "old-token");
    },
  );
  await t.test(
    "Twitch callback cannot survive a logout or swap to another session",
    async () => {
      await login();
      const q = await start("twitch");
      const old = { ...cookies };
      await call("logout");
      await login();
      assert.match(
        (
          await call("twitch", {}, q, origin, {
            ...cookies,
            paceman_session_flow: old.paceman_session_flow,
          })
        ).url,
        /expired/,
      );
      assert.match((await call("twitch", {}, q, origin, old)).url, /expired/);
      assert.equal((await users.findOne({})).accessCode, "old-token");
      await call("logout");
    },
  );
  await t.test("ban applied mid-session blocks both writes", async () => {
    await login();
    const q = await start("twitch");
    twitchId = "456";
    await users.updateOne({}, { $set: { banned: true } });
    assert.equal((await call("session")).data.banned, true);
    assert.match((await call("twitch", {}, q)).url, /expired/);
    assert.equal((await call("token", tokenData)).statusCode, 409);
    assert.equal((await users.findOne({})).accessCode, "old-token");
    assert.equal((await users.findOne({})).twitchId, "123");
    await users.updateOne({}, { $set: { banned: false } });
  });
  await t.test(
    "rotation requires explicit replacement and protects against stale tabs",
    async () => {
      assert.equal(
        (await call("token", { ...tokenData, replace: false })).statusCode,
        409,
      );
      const results = await Promise.all([
        call("token", tokenData),
        call("token", tokenData),
      ]);
      assert.deepEqual(results.map((r) => r.statusCode).sort(), [200, 409]);
      const token = results.find((r) => r.data).data.token;
      assert.match(token, /^[A-Za-z0-9]{32}$/);
      assert.equal((await users.findOne({})).accessCode, token);
      assert.equal(
        (await call("token", { ...tokenData, revision: 1 })).statusCode,
        409,
      );
      await users.updateOne({}, { $set: { tokenIssuedAt: new Date(0) } });
      assert.equal((await call("token", tokenData)).statusCode, 409);
      assert.equal(
        (await call("token", { ...tokenData, revision: 1 })).statusCode,
        200,
      );
      await call("logout");
    },
  );
  await t.test(
    "new users need Twitch, receive no automatic token, and sessions expire",
    async () => {
      await users.deleteMany({});
      await login();
      const first = { ...tokenData, replace: false };
      assert.equal((await call("token", first)).statusCode, 409);
      assert.equal(await users.countDocuments(), 0);
      assert.match(
        (await call("twitch", {}, await start("twitch"))).url,
        /open/,
      );
      assert.equal((await users.findOne({ uuid })).accessCode, undefined);
      assert.equal((await call("token", first)).statusCode, 200);
      const id = digest(cookies.paceman_session);
      assert(await sessions.findOne({ _id: id }));
      await sessions.updateOne(
        { _id: id },
        { $set: { expiresAt: new Date(0) } },
      );
      assert.equal((await call("session")).data, null);
      assert.equal((await call("token", first)).statusCode, 401);
    },
  );
});
