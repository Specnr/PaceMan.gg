export type Profile = {
  id: string;
  username: string | null;
  texture: string | null;
  pending: boolean;
};

export const base =
  process.env.NEXT_PUBLIC_PROFILE_API ||
  (process.env.NODE_ENV === "development"
    ? "http://localhost:8080/api/us"
    : "/api/us");
type Request = {
  id: string;
  resolve: (value: Profile) => void;
  reject: (error: unknown) => void;
};

// Coalesce simultaneous row mounts into one request per 50 players. SWR
// still caches by UUID, so sorting or inserting a run never reloads a list.
function batch(live: boolean) {
  let requests: Request[] = [];
  let timer: ReturnType<typeof setTimeout>;
  async function flush() {
    if (!requests.length) return;
    const items = requests;
    requests = [];
    try {
      const ids = items.map((item) => item.id).join(",");
      const response = await fetch(
        `${base}/profiles?ids=${ids}&live=${live ? 1 : 0}`,
        {
          signal: AbortSignal.timeout(10000),
        },
      );
      if (!response.ok) throw Error("Profile service unavailable");
      const profiles: Profile[] = await response.json();
      const byId = new Map(profiles.map((profile) => [profile.id, profile]));
      for (const item of items) {
        const profile = byId.get(item.id);
        if (profile) item.resolve(profile);
        else item.reject(Error("Missing player"));
      }
    } catch (error) {
      items.forEach((item) => item.reject(error));
    }
  }
  return (id: string) =>
    new Promise<Profile>((resolve, reject) => {
      requests.push({ id, resolve, reject });
      if (requests.length === 1) timer = setTimeout(() => void flush(), 25);
      if (requests.length === 50) {
        clearTimeout(timer);
        void flush();
      }
    });
}

export const liveLookup = batch(true);
export const lookup = batch(false);

export function headSource(profile?: Profile) {
  if (!profile || !/^[a-f0-9]{32}$/.test(profile.id)) return undefined;
  if (profile.texture) return `${base}/heads/${profile.texture}.png`;
  // Never persist a third-party result. As soon as UserService returns a
  // texture, its versioned URL replaces this temporary source.
  return `https://mc-heads.net/avatar/${profile.id}`;
}
