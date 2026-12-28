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
  let channelLookups = 0;
  let offline = false;
  const replies = {
    "/consumers/oauth2/v2.0/token": { access_token: "ms" },
    "/user/authenticate": { Token: "xbox" },
    "/xsts/authorize": {
      Token: "xsts",
      DisplayClaims: { xui: [{ uhs: "hash" }] },
    },
    "/authentication/login_with_xbox": { access_token: "mc" },
    "/minecraft/profile": {
      id: legacy,
      name: "Runner",
      skins: [
        {
          state: "ACTIVE",
          url: "https://textures.minecraft.net/texture/" + "a".repeat(64),
        },
      ],
    },
    "/oauth2/token": { access_token: "twitch" },
  };
  t.mock.method(global, "fetch", async (url, options) => {
    const path = new URL(url).pathname;
    if (path === "/entitlements/mcstore")
      return Response.json({
        items: [{ name: owns ? "game_minecraft" : "game_minecraft_bedrock" }],
      });
    if (path === "/helix/users") {
      const ids = new URL(url).searchParams.getAll("id");
      if (ids.length) {
        channelLookups++;
        if (offline) throw Error("Twitch unavailable");
        return Response.json({
          data: ids.reverse().map((id) => ({ id, login: "legacy" + id })),
        });
      }
      if (
        new URL(url).search ||
        options.headers.Authorization !== "Bearer twitch"
      )
        throw Error("Identity must come from the authorized user token alone");
      return Response.json({ data: [{ id: twitchId, login: "runner" }] });
    }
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
    const metadata = await db
      .collection("MinecraftProfiles")
      .findOne({ _id: legacy.toLowerCase() });
    assert.deepEqual(Object.keys(metadata.login).sort(), [
      "checked",
      "texture",
      "username",
    ]);
    assert.equal(metadata.login.texture, "a".repeat(64));
    assert.equal(metadata.login.username, "Runner");
  }
  await t.test(
    "reject invalid state, cancellation, replay, foreign origin and Bedrock-only accounts",
    async () => {
      assert.equal((await call("session")).data, null);
      assert.equal((await call("refreshProfile", { uuid })).statusCode, 401);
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
      assert.equal(
        (await call("refreshProfile", { uuid: randomUUID() })).statusCode,
        409,
      );
      assert.equal((await call("refreshProfile", { uuid })).statusCode, 202);
      assert.equal((await call("refreshProfile", { uuid })).statusCode, 429);
      assert.equal(account.hasToken, true);
      assert.deepEqual(account.alt, { id: "999", name: "legacy999" });
      assert.equal(account.twitch.name, "legacy555");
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
    "existing sessions resolve numeric legacy alts, cache names and retry failed lookups",
    async () => {
      await login();
      const id = digest(cookies.paceman_session);
      await users.updateOne({}, { $set: { alt: 456 } });
      const before = channelLookups;
      offline = true;
      assert.deepEqual((await call("session")).data.alt, {
        id: "456",
        name: null,
      });
      assert.equal((await call("session")).data.alt.name, null);
      assert.equal(channelLookups, before + 1);
      offline = false;
      await sessions.updateOne(
        { _id: id },
        { $set: { "altLookup.retryAfter": new Date(0) } },
      );
      assert.deepEqual((await call("session")).data.alt, {
        id: "456",
        name: "legacy456",
      });
      assert.equal((await call("session")).data.alt.name, "legacy456");
      assert.equal(channelLookups, before + 2);
      await users.updateOne({}, { $set: { alt: "999" } });
      await call("logout");
    },
  );
  const form = { uuid, expectedPrimary: "123", expectedAlt: "999" };
  async function startAlt(fields = { ...form, expectedAlt: "" }) {
    const result = await call("connectAlt", fields);
    const url = new URL(result.url);
    assert.equal(url.origin, "https://id.twitch.tv");
    assert.equal(url.searchParams.get("force_verify"), "true");
    return { code: "fake", state: url.searchParams.get("state") };
  }
  await t.test(
    "direct requests cannot set an alt or change the callback purpose",
    async () => {
      assert.match((await call("connectAlt", form)).url, /expired/);
      await login();
      const old = await users.findOne({});
      for (const action of ["connectAlt", "removeAlt"]) {
        assert.equal(
          (await call(action, form, {}, "https://foreign.example")).statusCode,
          403,
        );
        for (const invalid of [
          { uuid: randomUUID() },
          { expectedAlt: "123" },
          { expectedPrimary: "789" },
          { expectedAlt: { $ne: null } },
        ])
          assert.match(
            (await call(action, { ...form, ...invalid })).url,
            /expired/,
          );
      }
      assert.match(
        (
          await call(
            "twitch",
            {},
            { code: "fake", state: "forged", altId: "888" },
          )
        ).url,
        /expired/,
      );
      const otherSession = {
        ...cookies,
        paceman_session: "other-account-session",
      };
      await sessions.insertOne({
        ...(await sessions.findOne({ _id: digest(cookies.paceman_session) })),
        _id: digest(otherSession.paceman_session),
      });
      assert.match((await call("connectAlt", form)).url, /expired/);
      assert.match(
        (await call("connectAlt", { ...form, expectedAlt: "" })).url,
        /expired/,
      );
      assert.deepEqual(await users.findOne({}), old);
      assert.match((await call("removeAlt", form)).url, /alt-removed/);
      const q = await startAlt({
        ...form,
        expectedAlt: "",
        altId: "888",
        target: "primary",
      });
      assert.deepEqual(await users.findOne({}), { ...old, alt: null });
      const jar = { ...cookies };
      assert.match(
        (
          await call("twitch", {}, q, origin, {
            ...jar,
            paceman_session: "different",
          })
        ).url,
        /expired/,
      );
      twitchId = "777";
      assert.match(
        (await call("twitch", {}, { ...q, altId: "888", target: "primary" }))
          .url,
        /alt-linked/,
      );
      assert.deepEqual(await users.findOne({}), {
        ...old,
        alt: "777",
        altChannel: { id: "777", name: "runner" },
      });
      const before = channelLookups;
      assert.deepEqual(
        (await call("session", {}, {}, origin, otherSession)).data.alt,
        { id: "777", name: "runner" },
      );
      assert.equal(channelLookups, before);
      await call("logout", {}, {}, origin, otherSession);
      assert.deepEqual((await call("session")).data.alt, {
        id: "777",
        name: "runner",
      });
      assert.match((await call("twitch", {}, q, origin, jar)).url, /expired/);
      assert.match((await call("removeAlt", form)).url, /expired/);
      assert.match(
        (await call("removeAlt", { ...form, expectedAlt: "777", altId: "888" }))
          .url,
        /alt-removed/,
      );
      assert.deepEqual(await users.findOne({}), { ...old, alt: null });
      assert.equal((await call("session")).data.alt, null);
      twitchId = "999";
      assert.match(
        (await call("twitch", {}, await startAlt({ ...form, expectedAlt: "" })))
          .url,
        /alt-linked/,
      );
      assert.deepEqual(await users.findOne({}), {
        ...old,
        altChannel: { id: "999", name: "runner" },
      });
      await call("logout");
    },
  );
  await t.test(
    "duplicates, cancellations, invalid identities, bans and stale flows leave links intact",
    async () => {
      await login();
      twitchId = "999";
      assert.match(
        (await call("twitch", {}, await start("twitch"))).url,
        /alt-conflict/,
      );
      assert.match((await call("removeAlt", form)).url, /alt-removed/);
      const old = await users.findOne({});
      for (const [id, expected] of [
        ["123", "primary-conflict"],
        ["invalid", "failed"],
      ]) {
        twitchId = id;
        assert.equal(
          (await call("twitch", {}, await startAlt())).url,
          "/?account=" + expected,
        );
      }
      const { state } = await startAlt();
      assert.match(
        (await call("twitch", {}, { state, error: "access_denied" })).url,
        /cancelled/,
      );
      twitchId = "888";
      let q = await startAlt();
      await users.updateOne({}, { $set: { banned: true } });
      assert.match((await call("twitch", {}, q)).url, /expired/);
      assert.match((await call("removeAlt", form)).url, /expired/);
      await users.updateOne({}, { $set: { banned: false } });
      assert.deepEqual(await users.findOne({}), old);
      q = await startAlt();
      const oldJar = { ...cookies };
      await call("logout");
      assert.match(
        (await call("twitch", {}, q, origin, oldJar)).url,
        /expired/,
      );
      assert.deepEqual(await users.findOne({}), old);
      twitchId = "123";
    },
  );
  await t.test(
    "expired and competing alt flows cannot overwrite the first successful change",
    async () => {
      await login();
      const old = await users.findOne({});
      const expired = await startAlt();
      await sessions.updateOne(
        { provider: "twitch-alt", sessionId: digest(cookies.paceman_session) },
        { $set: { expiresAt: new Date(0) } },
      );
      twitchId = "888";
      assert.match((await call("twitch", {}, expired)).url, /expired/);
      assert.deepEqual(await users.findOne({}), old);
      const q1 = await startAlt();
      const jar = { ...cookies };
      const q2 = await startAlt();
      const results = await Promise.all([
        call("twitch", {}, q1, origin, jar),
        call("twitch", {}, q2),
      ]);
      assert.deepEqual(results.map((r) => r.url).sort(), [
        "/?account=alt-linked",
        "/?account=expired",
      ]);
      assert.deepEqual(await users.findOne({}), {
        ...old,
        alt: "888",
        altChannel: { id: "888", name: "runner" },
      });
      assert.match(
        (await call("removeAlt", { ...form, expectedAlt: "888" })).url,
        /alt-removed/,
      );
      twitchId = "123";
      await call("logout");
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
      assert.match(
        (await call("connectAlt", { ...form, expectedAlt: "" })).url,
        /expired/,
      );
      assert.equal((await call("token", first)).statusCode, 409);
      assert.equal(await users.countDocuments(), 0);
      assert.match(
        (await call("twitch", {}, await start("twitch"))).url,
        /open/,
      );
      assert.equal((await users.findOne({ uuid })).accessCode, undefined);
      const primary = twitchId;
      twitchId = "4567";
      assert.match(
        (
          await call(
            "twitch",
            {},
            await startAlt({ uuid, expectedPrimary: primary, expectedAlt: "" }),
          )
        ).url,
        /alt-linked/,
      );
      assert.equal((await users.findOne({ uuid })).accessCode, undefined);
      await call("removeAlt", {
        uuid,
        expectedPrimary: primary,
        expectedAlt: twitchId,
      });
      assert.equal((await users.findOne({ uuid })).alt, null);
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
