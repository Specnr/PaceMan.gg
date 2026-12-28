const test = require("node:test");
const assert = require("node:assert/strict");
const {
  base,
  headSource,
  liveLookup,
  lookup,
} = require("../components/playerProfiles.ts");

test("groups 101 cold rows into three batches and keeps live lookups separate", async (t) => {
  const calls = [];
  t.mock.method(global, "fetch", async (url) => {
    const query = new URL(url, "https://paceman.gg").searchParams;
    const ids = query.get("ids").split(",");
    calls.push([query.get("live"), ids.length]);
    return Response.json(ids.reverse().map((id) => ({ id, username: id })));
  });
  const ids = Array.from({ length: 101 }, (_, n) =>
    n.toString(16).padStart(32, "0"),
  );
  const rows = await Promise.all([...ids.map(lookup), liveLookup(ids[0])]);
  assert.deepEqual(
    rows.map((row) => row.id),
    [...ids, ids[0]],
  );
  assert.deepEqual(calls, [
    ["0", 50],
    ["0", 50],
    ["0", 1],
    ["1", 1],
  ]);
});

test("a failed batch rejects and can be retried", async (t) => {
  const id = "a".repeat(32);
  t.mock.method(
    global,
    "fetch",
    async () => new Response(null, { status: 503 }),
  );
  await assert.rejects(lookup(id));
  global.fetch.mock.mockImplementation(async () =>
    Response.json([{ id, pending: true }]),
  );
  assert.equal((await lookup(id)).pending, true);
});

test("wait for a profile before using MCHeads, then immediately prefer the local head", () => {
  const id = "f".repeat(32);
  const texture = "a".repeat(64);
  assert.equal(headSource(), undefined);
  assert.equal(headSource({ id: "invalid" }), undefined);
  assert.equal(
    headSource({ id, pending: true, texture: null }),
    "https://mc-heads.net/avatar/" + id,
  );
  assert.equal(
    headSource({ id, pending: true, texture }),
    base + "/heads/" + texture + ".png",
  );
  assert.equal(
    headSource({ id, pending: false, texture }),
    base + "/heads/" + texture + ".png",
  );
});
