import { createHash, randomBytes } from "node:crypto";

export const random = () => randomBytes(32).toString("base64url");
export const digest = (value: string) =>
  createHash("sha256").update(value).digest("base64url");
export function setting(key: string) {
  const value = process.env[key];
  if (!value) throw Error("Missing OAuth setting");
  return value;
}
export const microsoftCallback = () =>
  new URL(setting("MICROSOFT_REDIRECT_URI"));
export const twitchCallback = () => {
  const url = new URL(setting("NEXT_PUBLIC_REDIRECT_URL"));
  if (
    url.origin !== microsoftCallback().origin ||
    url.pathname !== "/api/twitch/oauth"
  )
    throw Error("Invalid callback");
  return url.href;
};

const microsoft = "https://login.microsoftonline.com/consumers/oauth2/v2.0/";
const minecraft = "https://api.minecraftservices.com/";
const scope = "XboxLive.signin";
export function authorization(
  provider: "microsoft" | "twitch",
  state: string,
  verifier: string,
) {
  if (provider === "twitch")
    return (
      "https://id.twitch.tv/oauth2/authorize?" +
      new URLSearchParams({
        client_id: setting("NEXT_PUBLIC_TWITCH_CLIENT_ID"),
        redirect_uri: twitchCallback(),
        response_type: "code",
        scope: "openid",
        force_verify: "true",
        state,
      })
    );
  return (
    microsoft +
    "authorize?" +
    new URLSearchParams({
      client_id: setting("MICROSOFT_CLIENT_ID"),
      redirect_uri: microsoftCallback().href,
      response_type: "code",
      scope,
      state,
      prompt: "select_account",
      code_challenge: digest(verifier),
      code_challenge_method: "S256",
    })
  );
}

async function request(url: string, options: RequestInit) {
  const response = await fetch(url, {
    ...options,
    redirect: "error",
    cache: "no-store",
    signal: options.signal ?? AbortSignal.timeout(12000),
  });
  if (!response.ok) {
    // Never log provider payloads, authorization codes, query strings or tokens.
    const { hostname, pathname } = new URL(url);
    console.warn(
      "Auth provider request failed",
      hostname,
      pathname,
      response.status,
    );
    throw Error("Provider request failed");
  }
  return response.json();
}

async function exchange(
  url: string,
  fields: Record<string, string>,
): Promise<string> {
  const data = await request(url, {
    method: "POST",
    body: new URLSearchParams({ ...fields, grant_type: "authorization_code" }),
  });
  if (!data.access_token) throw Error("Missing access token");
  return data.access_token;
}

function post(url: string, body: object) {
  return request(url, {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify(body),
  });
}

export class MissingGame extends Error {}

export async function minecraftIdentity(code: string, code_verifier: string) {
  const access = await exchange(microsoft + "token", {
    code,
    code_verifier,
    client_id: setting("MICROSOFT_CLIENT_ID"),
    client_secret: setting("MICROSOFT_CLIENT_SECRET"),
    redirect_uri: microsoftCallback().href,
    scope,
  });
  const xbox = await post("https://user.auth.xboxlive.com/user/authenticate", {
    Properties: {
      AuthMethod: "RPS",
      SiteName: "user.auth.xboxlive.com",
      RpsTicket: "d=" + access,
    },
    RelyingParty: "http://auth.xboxlive.com",
    TokenType: "JWT",
  });
  if (!xbox.Token) throw Error("Xbox sign-in failed");
  const xsts = await post("https://xsts.auth.xboxlive.com/xsts/authorize", {
    Properties: { SandboxId: "RETAIL", UserTokens: [xbox.Token] },
    RelyingParty: "rp://api.minecraftservices.com/",
    TokenType: "JWT",
  });
  const hash = xsts.DisplayClaims?.xui?.[0]?.uhs;
  if (!hash || !xsts.Token) throw Error("Missing XSTS identity");
  const login = await post(minecraft + "authentication/login_with_xbox", {
    identityToken: "XBL3.0 x=" + hash + ";" + xsts.Token,
  });
  if (!login.access_token) throw Error("Minecraft login failed");
  const headers = { Authorization: "Bearer " + login.access_token };
  const entitlements = await request(minecraft + "entitlements/mcstore", {
    headers,
  });
  if (
    !entitlements.items?.some((item: { name: string }) =>
      ["game_minecraft", "product_minecraft"].includes(item.name),
    )
  )
    throw new MissingGame();
  const profile = await request(minecraft + "minecraft/profile", { headers });
  if (
    typeof profile.id !== "string" ||
    !/^([a-f0-9]{32})$/i.test(profile.id) ||
    typeof profile.name !== "string" ||
    !profile.name
  )
    throw new MissingGame();
  const uuid = profile.id
    .toLowerCase()
    .replace(/^(.{8})(.{4})(.{4})(.{4})(.{12})$/, "$1-$2-$3-$4-$5");
  const active = Array.isArray(profile.skins)
    ? profile.skins.find((skin: { state?: string }) => skin?.state === "ACTIVE")
    : undefined;
  const texture =
    typeof active?.url === "string"
      ? /^https?:\/\/textures\.minecraft\.net\/texture\/([a-f0-9]{40,64})$/.exec(
          active.url,
        )?.[1]
      : undefined;
  return { uuid, username: profile.name as string, texture };
}

// Older users only have an ID. A missing channel name must never block login.
export async function existingChannels(ids: string[]) {
  const names = new Map<string, { id: string; name: string }>();
  if (!ids.length) return names;
  try {
    const client_id = setting("NEXT_PUBLIC_TWITCH_CLIENT_ID");
    const app = await request("https://id.twitch.tv/oauth2/token", {
      method: "POST",
      body: new URLSearchParams({
        client_id,
        client_secret: setting("TWITCH_SECRET"),
        grant_type: "client_credentials",
      }),
      signal: AbortSignal.timeout(2000),
    });
    const { data } = await request(
      "https://api.twitch.tv/helix/users?" +
        new URLSearchParams(ids.map((id) => ["id", id])),
      {
        headers: {
          Authorization: "Bearer " + app.access_token,
          "Client-Id": client_id,
        },
        signal: AbortSignal.timeout(2000),
      },
    );
    for (const channel of data) {
      if (
        ids.includes(channel.id) &&
        typeof channel.login === "string" &&
        channel.login
      )
        names.set(channel.id, { id: channel.id, name: channel.login });
    }
  } catch {}
  return names;
}

export async function twitchIdentity(code: string) {
  const client_id = setting("NEXT_PUBLIC_TWITCH_CLIENT_ID");
  const access = await exchange("https://id.twitch.tv/oauth2/token", {
    code,
    client_id,
    client_secret: setting("TWITCH_SECRET"),
    redirect_uri: twitchCallback(),
  });
  const { data } = await request("https://api.twitch.tv/helix/users", {
    headers: { Authorization: "Bearer " + access, "Client-Id": client_id },
  });
  if (
    data?.length !== 1 ||
    typeof data[0].id !== "string" ||
    !/^\d+$/.test(data[0].id) ||
    typeof data[0].login !== "string" ||
    !data[0].login
  )
    throw Error("Invalid Twitch account");
  return { id: data[0].id as string, name: data[0].login as string };
}
