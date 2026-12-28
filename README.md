# PaceMan UI

## Startup

This is a Next.js project, dev startup works as usual:

```
npm i
npm run dev
```

## Local account testing

Use Node 22 and a disposable MongoDB on loopback. In .env.local configure
MICROSOFT_CLIENT_ID, MICROSOFT_CLIENT_SECRET, NEXT_PUBLIC_TWITCH_CLIENT_ID,
TWITCH_SECRET and these exact web callbacks registered with the providers.

    MICROSOFT_REDIRECT_URI=http://localhost:3000/api/auth/microsoft/callback
    NEXT_PUBLIC_REDIRECT_URL=http://localhost:3000/api/twitch/oauth

The Twitch exchange uses the same callback as authorization. TOKEN_REDIRECT_URL
is obsolete. Use a process-level MONGO_URI override to keep local data isolated.

    $env:MONGO_URI="mongodb://127.0.0.1:27017/paceman_local"
    npm run dev

Open http://localhost:3000. Sign in, link Twitch and generate a disposable key.
Use a local gateway for tracker checks. Local keys cannot authenticate to production.
For automated checks run npm run test:auth. This uses mocked providers and a
random test database on 127.0.0.1, port 27017 or TEST_MONGO_PORT.

## Before rollout

- Deploy the EventGateway string-key check first. New linked users have no
  accessCode until they generate one. Keep the existing tracker field and format.
- Check Users for duplicate UUIDs after removing dashes and normalizing case.
  Resolve ambiguous accounts individually. Never bulk-reset keys. Check that
  any unique accessCode index permits multiple users without a key.
- MongoDB must support computed find projections (4.4+). The service creates
  a TTL index on Sessions.expiresAt and a case-insensitive unique index on
  string Users.uuid values at first link. Verify index permissions and conflicts.
- Register both production callbacks under https://paceman.gg. Route /api/auth/*,
  /api/account/token and /api/twitch/* to Next.js without caching. Preserve
  Origin and cookies, omit OAuth query strings from logs and rate-limit sign-in
  starts at the reverse proxy. Keep the client secret server-side.
- Verify an existing runner, a new runner, Game Pass, cancellation, and a banned
  account before switching traffic. Test both Any% and AA with a local tracker.

## Alternate Twitch accounts

After linking the primary, My Account offers one optional alternate. The
same Twitch callback verifies both. POST /api/twitch/alt/link only begins
OAuth. The session-bound, single-use flow selects the slot and the authenticated
Helix response supplies the new ID. POST /api/twitch/alt/remove only clears
the current alternate. Remove the current alternate before linking a new one.
Submitted IDs are stale-form checks. Neither action
rotates a tracker token. Existing Users.alt values remain in use.

Deploy the UserService change retiring /api/us/user/setalt and confirm it is
unavailable. Forward /api/twitch/* to Next with Origin and cookies intact.
Drain old UI instances before enabling changes. In-flight flows from an older
version may need to be restarted. No new Twitch redirect URI is required.

Run npm run test:auth against disposable loopback MongoDB. For a manual check
use two Twitch accounts. Try selecting the primary as the alternate, cancel
authorization, then test linking and removing the second channel. Verify the
tracker still works with the original token and the primary is unchanged.

## Player profiles

Deploy UserService first. Forward GET /api/us/profiles and /api/us/heads/*.png
to UserService and POST /api/account/refresh-profile to Next.js. Keep this
POST same-origin and uncached. Use the same MongoDB database and
MinecraftProfiles collection in both apps. The refresh button requests
a new lookup for the signed-in UUID once per five minutes.

Development defaults to http://localhost:8080/api/us. Set NEXT_PUBLIC_PROFILE_API
before building to override this base without a trailing slash. Production
defaults to /api/us. Check Any%, AA, trophies, rankings, completions, event
whitelists and My Account. Profile requests run separately from pace polling.

When no texture is available from UserService, PlayerHead temporarily loads
the public UUID avatar from mc-heads.net with no referrer. The client waits
for the initial profile response before using this fallback, unless that
request fails. A cached texture always wins, including during revalidation.
Rows with no custom skin may continue using MCHeads. Allow this origin in
the image policy. Run node --import tsx --test tests/playerProfiles.test.cjs
to check batching and source selection.
