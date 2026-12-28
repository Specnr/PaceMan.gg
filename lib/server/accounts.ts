import { MongoClient, type ObjectId } from "mongodb";
import { randomInt } from "node:crypto";
import { microsoftCallback, setting } from "./providers";

export const lifetime = 30 * 86400;
export type Player = { uuid: string; username: string };
type Channel = { id: string; name: string };
export type Connections = {
  _id: ObjectId;
  twitchId: string | null;
  alt: string | number | null;
};
type Session = Player & {
  twitch?: Channel | null;
  alt?: Channel | null;
  altLookup?: { id: string; retryAfter: Date };
  _id: string;
  createdAt: Date;
  expiresAt: Date;
};
type Flow = {
  _id: string;
  provider: "microsoft" | "twitch" | "twitch-alt";
  expected?: Connections | null;
  sessionId: string;
  expiresAt: Date;
  returnTo: string;
};
type User = {
  uuid: string;
  twitchId?: string | null;
  alt?: string | number | null;
  altChannel?: Channel;
  twitchName?: string;
  banned: boolean;
  accessCode?: string;
  tokenRevision?: number;
  tokenIssuedAt?: Date;
};

async function connect() {
  const client = new MongoClient(setting("MONGO_URI"), {
    serverSelectionTimeoutMS: 5000,
  });
  // A developer's .env.local may still point at the shared production database.
  if (microsoftCallback().hostname === "localhost") {
    const { hosts, srvHost } = client.options;
    if (
      srvHost ||
      hosts.length !== 1 ||
      !["localhost", "127.0.0.1", "::1"].includes(hosts[0].host ?? "")
    ) {
      throw Error("Local authentication requires a local MongoDB instance");
    }
  }
  const db = client.db();
  const sessions = db.collection<Session>("Sessions");
  const flows = db.collection<Flow>("Sessions");
  const users = db.collection<User>("Users");
  try {
    await sessions.createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 });
    return { client, sessions, flows, users };
  } catch (error) {
    await client.close();
    throw error;
  }
}
let pool: ReturnType<typeof connect> | undefined;
export function database() {
  return (pool ??= connect().catch((error) => {
    pool = undefined;
    throw error;
  }));
}

export async function findSession(id: string) {
  if (!id) return null;
  return (await database()).sessions.findOne({
    _id: id,
    expiresAt: { $gt: new Date() },
    uuid: { $exists: true },
  });
}

const uuidCollation = { locale: "en", strength: 2 as const };
export async function findPlayer(uuid: string) {
  const compact = uuid.replaceAll("-", "");
  const users = (await database()).users;
  const matches = await users
    .find<
      Omit<User, "accessCode"> & {
        _id: import("mongodb").ObjectId;
        hasToken: boolean;
      }
    >(
      { uuid: { $in: [uuid, compact] } },
      {
        collation: uuidCollation,
        projection: {
          uuid: 1,
          banned: 1,
          twitchId: 1,
          twitchName: 1,
          alt: 1,
          altChannel: 1,
          tokenRevision: 1,
          hasToken: {
            $gt: [{ $strLenCP: { $ifNull: ["$accessCode", ""] } }, 0],
          },
        },
      },
    )
    .limit(2)
    .toArray();
  if (matches.length > 1) throw Error("Ambiguous Minecraft account");
  return matches[0] ?? null;
}

// Check both slots in the write itself. A stale tab or callback cannot overwrite
// a different connection, including a simultaneous change of the primary.
export async function removeAlt(expected: Connections) {
  if (!expected.alt || !expected.twitchId) return false;
  const { users } = await database();
  const result = await users.updateOne(
    { ...expected, banned: false },
    { $set: { alt: null }, $unset: { altChannel: "" } },
  );
  return result.modifiedCount === 1;
}

export async function link(
  uuid: string,
  twitch: Channel,
  expected: Connections | null,
  alternate: boolean,
) {
  const { users } = await database();
  const existing = await findPlayer(uuid);
  if (existing?.banned) return "expired";
  const fields = { twitchId: twitch.id, twitchName: twitch.name };
  if (expected) {
    if (
      !existing?._id.equals(expected._id) ||
      (existing.twitchId ?? null) !== expected.twitchId ||
      (existing.alt ?? null) !== expected.alt
    )
      return "expired";
    if (alternate && (!expected.twitchId || expected.alt !== null))
      return "expired";
    if (alternate && twitch.id === expected.twitchId) return "primary-conflict";
    if (twitch.id === String(expected.alt)) return "alt-conflict";
    const update = await users.updateOne(
      { ...expected, banned: false },
      { $set: alternate ? { alt: twitch.id, altChannel: twitch } : fields },
    );
    return update.matchedCount === 1 ? "open" : "expired";
  }
  if (alternate || existing) return "expired";
  // Require a unique UUID index before accepting first links.
  await users.createIndex(
    { uuid: 1 },
    {
      name: "auth_uuid_unique",
      unique: true,
      collation: uuidCollation,
      partialFilterExpression: { uuid: { $type: "string" } },
    },
  );
  const result = await users.updateOne(
    { uuid },
    {
      $setOnInsert: {
        uuid,
        ...fields,
        banned: false,
        alt: null,
        daily: 0,
        weekly: 0,
        monthly: 0,
      },
    },
    { upsert: true, collation: uuidCollation },
  );
  return result.upsertedCount === 1 ? "open" : "expired";
}

// Keep the tracker's existing 32-character alphanumeric format.
function makeToken() {
  const alphabet =
    "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";
  return Array.from(
    { length: 32 },
    () => alphabet[randomInt(alphabet.length)],
  ).join("");
}
export async function issue(uuid: string, revision: number, replace: boolean) {
  const player = await findPlayer(uuid);
  if (!player?.twitchId || player.banned || player.hasToken !== replace)
    return null;
  const accessCode = makeToken();
  const result = await (
    await database()
  ).users.updateOne(
    {
      _id: player._id,
      banned: false,
      twitchId: player.twitchId,
      // Avoid repeated rotations from rapid requests across sessions.
      $or: [
        { tokenIssuedAt: { $exists: false } },
        { tokenIssuedAt: { $lt: new Date(Date.now() - 5000) } },
      ],
      tokenRevision: revision === 0 ? { $exists: false } : revision,
    },
    {
      $set: { accessCode, tokenIssuedAt: new Date() },
      $inc: { tokenRevision: 1 },
    },
  );
  return result.modifiedCount === 1 ? accessCode : null;
}
