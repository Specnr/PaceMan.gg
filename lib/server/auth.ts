import type { NextApiRequest, NextApiResponse } from "next";
import {
  database,
  findPlayer,
  findSession,
  issue,
  lifetime,
  link,
  removeAlt,
  type Connections,
} from "./accounts";
import {
  authorization,
  existingChannels,
  digest,
  microsoftCallback,
  minecraftIdentity,
  MissingGame,
  random,
  twitchIdentity,
} from "./providers";

type Action =
  | "session"
  | "login"
  | "connect"
  | "connectAlt"
  | "removeAlt"
  | "microsoft"
  | "twitch"
  | "refreshProfile"
  | "token"
  | "logout";
const callbacks = ["microsoft", "twitch"];
function returnPath(value: unknown, origin: string) {
  if (
    typeof value !== "string" ||
    !value.startsWith("/") ||
    value.length > 2048
  )
    return "/";
  const url = new URL(value, origin);
  if (
    url.origin !== origin ||
    url.pathname.startsWith("//") ||
    url.pathname.startsWith("/api/")
  )
    return "/";
  return url.pathname + url.search + url.hash;
}
function result(path: string, status: string) {
  const url = new URL(path, "https://paceman.gg");
  url.searchParams.set("account", status);
  return url.pathname + url.search + url.hash;
}
export function endpoint(action: Action) {
  return async function handler(req: NextApiRequest, res: NextApiResponse) {
    res.setHeader("Cache-Control", "private, no-store");
    res.setHeader("Referrer-Policy", "no-referrer");
    const callback = callbacks.includes(action);
    const method = callback || action === "session" ? "GET" : "POST";
    if (req.method !== method) {
      res.setHeader("Allow", method);
      return res.status(405).end();
    }
    let path = "/";
    try {
      const { origin, protocol, hostname } = microsoftCallback();
      const secure = protocol === "https:";
      if (!secure && hostname !== "localhost") throw Error("HTTPS required");
      if (method === "POST" && req.headers.origin !== origin)
        return res.status(403).end();
      const name = (secure ? "__Host-" : "") + "paceman_session";
      const cookie = (key: string, value: string, age: number) =>
        key +
        "=" +
        value +
        "; HttpOnly; SameSite=Lax; Path=/; Max-Age=" +
        age +
        (secure ? "; Secure" : "");
      const raw = req.cookies[name];
      const id = raw ? digest(raw) : "";
      if (action === "logout") {
        if (id) await (await database()).sessions.deleteOne({ _id: id });
        res.setHeader("Set-Cookie", cookie(name, "", 0));
        return res.status(204).end();
      }
      if (action === "session") {
        const session = await findSession(id);
        if (!session) return res.json(null);
        const user = await findPlayer(session.uuid);
        // Older sessions and manual links may only have the Twitch ID.
        const altId = user?.alt ? String(user.alt) : "";
        let alt = session.alt?.id === altId ? session.alt : user?.altChannel;
        if (
          altId &&
          alt?.id !== altId &&
          !(
            session.altLookup?.id === altId &&
            session.altLookup.retryAfter > new Date()
          )
        ) {
          alt = (await existingChannels([altId])).get(altId);
          const { sessions } = await database();
          await sessions
            .updateOne(
              { _id: id },
              alt
                ? { $set: { alt }, $unset: { altLookup: "" } }
                : {
                    $set: {
                      altLookup: {
                        id: altId,
                        retryAfter: new Date(Date.now() + 60000),
                      },
                    },
                  },
            )
            .catch(() => {});
        }
        return res.json({
          username: session.username,
          uuid: session.uuid,
          banned: !!user?.banned,
          twitch: user?.twitchId
            ? {
                name:
                  (session.twitch?.id === user.twitchId
                    ? session.twitch.name
                    : user.twitchName) || null,
                id: user.twitchId,
              }
            : null,
          alt: altId
            ? {
                id: altId,
                name: alt?.id === altId ? alt.name : null,
              }
            : null,
          hasToken: !!user?.hasToken,
          revision: user?.tokenRevision ?? 0,
        });
      }
      if (action === "refreshProfile") {
        const session = await findSession(id);
        if (!session) return res.status(401).end();
        if (session.uuid !== req.body?.uuid) return res.status(409).end();
        const { client } = await database();
        const profiles = client
          .db()
          .collection<{ _id: string; refreshAt?: number }>("MinecraftProfiles");
        const key = session.uuid.replace(/-/g, "");
        const now = Date.now();
        // A single cooldown per player, even across browsers and sessions.
        const updated = await profiles.updateOne(
          { _id: key },
          [
            {
              $set: {
                refreshAt: {
                  $cond: [
                    { $lte: [{ $ifNull: ["$refreshAt", 0] }, now - 5 * 60000] },
                    now,
                    "$refreshAt",
                  ],
                },
              },
            },
          ],
          { upsert: true },
        );
        return res
          .status(updated.modifiedCount || updated.upsertedCount ? 202 : 429)
          .end();
      }
      if (action === "token") {
        const session = await findSession(id);
        if (!session) return res.status(401).end();
        const { revision, replace, uuid } = req.body ?? {};
        if (
          uuid !== session.uuid ||
          !Number.isSafeInteger(revision) ||
          typeof replace !== "boolean"
        )
          return res.status(409).end();
        const token = await issue(session.uuid, revision, replace);
        if (!token) return res.status(409).end();
        return res.json({ token });
      }
      const { sessions, flows } = await database();
      const flowCookie = name + "_flow";
      if (
        action === "login" ||
        action === "connect" ||
        action === "connectAlt" ||
        action === "removeAlt"
      ) {
        path = returnPath(req.body?.returnTo, origin);
        const provider = action === "login" ? "microsoft" : "twitch";
        let expected: Connections | null = null;
        if (provider === "twitch") {
          const session = await findSession(id);
          const user = session && (await findPlayer(session.uuid));
          if (!session || session.uuid !== req.body?.uuid || user?.banned)
            return void res.redirect(303, result(path, "expired"));
          if (user)
            expected = {
              _id: user._id,
              twitchId: user.twitchId ?? null,
              alt: user.alt ?? null,
            };
          // Submitted IDs are only stale-form checks. Never use them as link targets.
          if (
            action !== "connect" &&
            (!expected?.twitchId ||
              (action === "connectAlt" && expected.alt !== null) ||
              req.body.expectedPrimary !== expected.twitchId ||
              req.body.expectedAlt !== String(expected.alt ?? ""))
          )
            return void res.redirect(303, result(path, "expired"));
          if (action === "removeAlt") {
            const removed = expected && (await removeAlt(expected));
            return void res.redirect(
              303,
              result(path, removed ? "alt-removed" : "expired"),
            );
          }
        }
        const verifier = random(),
          state = random();
        const url = authorization(provider, state, verifier);
        await flows.insertOne({
          _id: "flow:" + digest(state + ":" + verifier),
          provider: action === "connectAlt" ? "twitch-alt" : provider,
          expected,
          sessionId: id,
          returnTo: path,
          expiresAt: new Date(Date.now() + 600000),
        });
        res.setHeader("Set-Cookie", cookie(flowCookie, verifier, 600));
        return void res.redirect(303, url);
      }
      const { state, code } = req.query;
      const verifier = req.cookies[flowCookie];
      if (!verifier || typeof state !== "string")
        return void res.redirect(303, result("/", "expired"));
      const flow = (
        await flows.findOneAndDelete({
          _id: "flow:" + digest(state + ":" + verifier),
          provider:
            action === "twitch"
              ? { $in: ["twitch", "twitch-alt"] }
              : "microsoft",
          sessionId: id,
          expiresAt: { $gt: new Date() },
        })
      ).value;
      if (!flow) return void res.redirect(303, result("/", "expired"));
      path = flow.returnTo;
      const cookies = [cookie(flowCookie, "", 0)];
      res.setHeader("Set-Cookie", cookies);
      if (typeof code !== "string" || !code)
        return void res.redirect(
          303,
          result(
            path,
            req.query.error === "access_denied" ? "cancelled" : "failed",
          ),
        );
      if (action === "microsoft") {
        const { texture, ...player } = await minecraftIdentity(code, verifier);
        // Only publish verified public metadata. Cache failure must not block sign-in.
        if (texture) {
          const { client } = await database();
          await client
            .db()
            .collection<{ _id: string }>("MinecraftProfiles")
            .updateOne(
              { _id: player.uuid.replace(/-/g, "") },
              {
                $set: {
                  login: {
                    username: player.username,
                    texture,
                    checked: Date.now(),
                  },
                },
              },
              { upsert: true },
            )
            .catch(() =>
              console.warn("Could not seed Minecraft profile cache"),
            );
        }
        const user = await findPlayer(player.uuid);
        const names = await existingChannels([
          ...(user?.twitchId && !user.twitchName ? [user.twitchId] : []),
          ...(user?.alt ? [String(user.alt)] : []),
        ]);
        const key = random();
        await sessions.insertOne({
          ...player,
          twitch: names.get(user?.twitchId ?? "") ?? null,
          alt: names.get(String(user?.alt ?? "")) ?? null,
          _id: digest(key),
          createdAt: new Date(),
          expiresAt: new Date(Date.now() + lifetime * 1000),
        });
        if (id) await sessions.deleteOne({ _id: id });
        res.setHeader("Set-Cookie", [...cookies, cookie(name, key, lifetime)]);
      } else {
        if (
          flow.expected === undefined ||
          (flow.provider !== "twitch" && flow.provider !== "twitch-alt")
        )
          return void res.redirect(303, result(path, "expired"));
        const alternate = flow.provider === "twitch-alt";
        const twitch = await twitchIdentity(code);
        const session = await findSession(id);
        if (!session) return void res.redirect(303, result(path, "expired"));
        const status = await link(
          session.uuid,
          twitch,
          flow.expected,
          alternate,
        );
        if (status !== "open")
          return void res.redirect(303, result(path, status));
        if (alternate) {
          // Display cache only. A failed refresh must not invalidate a completed link.
          await sessions
            .updateOne({ _id: id }, { $set: { alt: twitch } })
            .catch(() => {});
          return void res.redirect(303, result(path, "alt-linked"));
        }
      }
      return void res.redirect(303, result(path, "open"));
    } catch (error) {
      if (
        callback ||
        action === "login" ||
        action === "connect" ||
        action === "connectAlt" ||
        action === "removeAlt"
      )
        return void res.redirect(
          303,
          result(path, error instanceof MissingGame ? "ownership" : "failed"),
        );
      return res.status(503).end();
    }
  };
}
