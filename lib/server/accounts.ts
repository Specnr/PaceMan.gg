import { MongoClient } from "mongodb";
import { randomInt } from "node:crypto";
import { microsoftCallback, setting } from "./providers";

export const lifetime = 30 * 86400;
export type Player = { uuid: string; username: string };
type Session = Player & {
  twitch?: { id: string; name: string } | null;
  _id: string;
  createdAt: Date;
  expiresAt: Date;
};
type Flow = {
  _id: string;
  provider: "microsoft" | "twitch";
  sessionId: string;
  expiresAt: Date;
  returnTo: string;
};
type User = {
  uuid: string;
  twitchId?: string;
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

export async function link(uuid: string, twitch: { id: string; name: string }) {
  const { users } = await database();
  const existing = await findPlayer(uuid);
  if (existing?.banned) return false;
  const fields = { twitchId: twitch.id, twitchName: twitch.name };
  if (existing) {
    const update = await users.updateOne(
      { _id: existing._id, banned: false },
      { $set: fields },
    );
    return update.matchedCount === 1;
  }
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
  return result.upsertedCount === 1;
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
