import { useSWRConfig } from "swr";
import { useModalTransition } from "./useModalTransition";
import { useEffect, useState } from "react";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faMicrosoft, faTwitch } from "@fortawesome/free-brands-svg-icons";
import {
  faTimes,
  faCopy,
  faCheck,
  faBan,
  faKey,
} from "@fortawesome/free-solid-svg-icons";
import { useModal } from "@/app/context/ModalContext";
import PlayerHead, { usePlayerProfile } from "../PlayerHead";

const connectionButton =
  "ml-auto rounded-md bg-gray-700 px-3 py-1.5 hover:bg-gray-600 disabled:opacity-40";
const primary =
  "inline-flex items-center justify-center gap-2 rounded-md px-4 py-2.5 bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-700 hover:to-indigo-700 font-semibold text-white shadow-lg hover:shadow-purple-500/20 transition disabled:opacity-40 disabled:cursor-not-allowed";
const messages: Record<string, string> = {
  cancelled: "Authorization cancelled. No changes were made.",
  expired: "This request expired or your account changed. Please try again.",
  ownership:
    "We couldn't verify Minecraft Java Edition. Sign in with an account that owns the game and has a Java profile.",
  "primary-conflict":
    "That’s your primary Twitch account. Switch accounts on Twitch and try again.",
  "alt-conflict":
    "This channel is your alternate. Remove your alternate before making it primary.",
  failed: "We couldn't complete authorization. Please try again.",
};

export default function AuthModal({ onClose }: { onClose: () => void }) {
  const { account, accountError, refresh, notice, openTutorialModal } =
    useModal();
  const profile = usePlayerProfile(account?.uuid);
  const { mutate } = useSWRConfig();
  const [skinStatus, setSkinStatus] = useState("");
  async function refreshSkin() {
    if (!account) return;
    setSkinStatus("Requesting…");
    try {
      const result = await fetch("/api/account/refresh-profile", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ uuid: account.uuid }),
      });
      if (result.status === 429)
        return setSkinStatus("Try again in a few minutes.");
      if (!result.ok) throw Error();
      const id = account.uuid.replace(/-/g, "").toLowerCase();
      await mutate(
        (key) =>
          Array.isArray(key) && key[0] === "minecraft-profile" && key[1] === id,
      );
      setSkinStatus("Refresh requested.");
    } catch {
      setSkinStatus("Couldn’t refresh. Try again.");
    }
  }
  const { ref: dialog, dismiss } =
    useModalTransition<HTMLDialogElement>(onClose);
  const [error, setError] = useState(messages[notice] || "");
  const [change, setChange] = useState<"primary" | "alt" | "remove" | null>(
    null,
  );
  useEffect(
    () => setChange(null),
    [account?.uuid, account?.twitch?.id, account?.alt?.id],
  );
  const [confirm, setConfirm] = useState(false);
  const [issued, setIssued] = useState<{
    uuid: string;
    token: string;
    revision: number;
  }>();
  const [copied, setCopied] = useState(false);
  const [busy, setBusy] = useState(false);
  const [path, setPath] = useState("/");
  useEffect(() => {
    const el = dialog.current!;
    el.showModal();
    setPath(location.pathname + location.search + location.hash);
    return () => el.close();
  }, []);
  const token =
    issued &&
    issued.uuid === account?.uuid &&
    issued.revision >= account.revision
      ? issued.token
      : null;
  async function submit(logout = false) {
    if (!account || busy) return;
    setBusy(true);
    setError("");
    try {
      const response = await fetch(
        logout ? "/api/auth/logout" : "/api/account/token",
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            uuid: account.uuid,
            revision: account.revision,
            replace: account.hasToken,
          }),
        },
      );
      if (!response.ok) throw Error();
      if (logout) {
        await dismiss(() => void refresh());
      } else {
        const { token } = await response.json();
        setChange(null);
        setIssued({
          uuid: account.uuid,
          token,
          revision: account.revision + 1,
        });
        setConfirm(false);
        await refresh();
      }
    } catch {
      setConfirm(false);
      setError(
        logout
          ? "Could not confirm logout. Please retry."
          : "Could not confirm token generation. Check your account and wait five seconds before retrying.",
      );
      await refresh().catch(() => {});
    } finally {
      setBusy(false);
    }
  }
  async function copy() {
    if (!token) return;
    try {
      await navigator.clipboard.writeText(token);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setError("Select the token and copy it manually.");
    }
  }
  return (
    <dialog
      ref={dialog}
      aria-labelledby="account-heading"
      onCancel={(e) => {
        e.preventDefault();
        if (!busy) void dismiss();
      }}
      onClick={(e) => {
        if (e.target === dialog.current && !busy && !token) void dismiss();
      }}
      className="modal-layer modal-panel m-auto w-[calc(100%-2rem)] max-w-md rounded-xl border border-gray-700 bg-gray-800 text-white shadow-xl backdrop:bg-gray-950/80 backdrop:backdrop-blur-sm"
    >
      <div className="divide-y divide-gray-700">
        <div className="relative p-5 text-center">
          <h2
            id="account-heading"
            className="px-6 text-xl sm:text-2xl font-semibold bg-clip-text text-transparent bg-gradient-to-r from-purple-400 to-indigo-400"
          >
            {account ? "My Account" : "Sign In to PaceMan"}
          </h2>
          <button
            aria-label="Close account"
            disabled={busy}
            onClick={() => dismiss()}
            className="absolute top-5 right-3 size-8 rounded-full text-gray-400 hover:bg-gray-700 hover:text-white"
          >
            <FontAwesomeIcon icon={faTimes} />
          </button>
        </div>
        {!error &&
          !change &&
          (notice === "alt-linked" || notice === "alt-removed") && (
            <p role="status" className="px-6 py-3 text-sm text-emerald-300">
              {notice === "alt-linked"
                ? "Alternate Twitch account linked."
                : "Alternate Twitch account removed."}
            </p>
          )}
        {error && (
          <p role="alert" className="p-4 text-sm text-amber-200">
            {error}
          </p>
        )}
        {accountError && !token ? (
          <div className="p-6 text-center">
            Unable to load your account.{" "}
            <button className="text-purple-300" onClick={() => refresh()}>
              Retry
            </button>
          </div>
        ) : account === undefined ? (
          <p className="p-6 text-center">Loading account…</p>
        ) : !account ? (
          <form
            method="post"
            action="/api/auth/login"
            className="space-y-5 p-6 text-center"
          >
            <input type="hidden" name="returnTo" value={path} />
            <p className="text-gray-300">
              Use the Microsoft account that owns your Minecraft Java Edition
              profile.
            </p>
            <button className={primary + " w-full"}>
              <FontAwesomeIcon icon={faMicrosoft} />
              Continue with Microsoft
            </button>
          </form>
        ) : (
          <>
            <div className="flex items-center gap-4 p-6">
              <PlayerHead
                profile={profile}
                alt=""
                width={48}
                height={48}
                className="shadow-md"
              />
              <div>
                <span className="text-xl font-semibold">
                  {profile?.username ?? account.username}
                </span>
                <button
                  type="button"
                  disabled={skinStatus === "Requesting…" || profile?.pending}
                  onClick={refreshSkin}
                  className="block text-sm text-purple-400 hover:text-purple-300 disabled:text-gray-400"
                >
                  {profile?.pending ? "Refreshing…" : "Refresh skin and name"}
                </button>
                {skinStatus && (
                  <span role="status" className="text-xs text-gray-400">
                    {skinStatus}
                  </span>
                )}
              </div>
            </div>
            {account.banned && (
              <div
                role="alert"
                className="bg-red-950/40 p-5 text-sm text-red-200"
              >
                <strong>
                  <FontAwesomeIcon icon={faBan} /> Your account is banned.
                </strong>
                <p className="mt-1">
                  You can’t submit runs, change Twitch accounts or generate
                  access tokens.
                </p>
              </div>
            )}
            <form
              action="/api/twitch/link"
              method="post"
              className="space-y-3 p-6"
            >
              <input type="hidden" name="returnTo" value={path} />
              <input type="hidden" name="uuid" value={account.uuid} />
              <h3 className="font-semibold">Twitch Account</h3>
              {account.twitch ? (
                <div className="flex flex-wrap items-center gap-2 text-sm">
                  <FontAwesomeIcon
                    icon={faTwitch}
                    className="text-purple-400"
                  />
                  <span className="break-all">
                    {account.twitch.name || "ID " + account.twitch.id}
                  </span>
                  <span className="text-emerald-400">Connected</span>
                  {!account.banned && (
                    <button
                      type="button"
                      onClick={() =>
                        setChange(change === "primary" ? null : "primary")
                      }
                      disabled={busy || !!token}
                      className={connectionButton}
                    >
                      {change === "primary" ? "Cancel" : "Change"}
                    </button>
                  )}
                </div>
              ) : account.banned ? (
                <p className="text-gray-400">Not connected</p>
              ) : (
                <button className="w-full rounded-md bg-[#772ce8] py-2.5 font-semibold hover:bg-[#6524c8]">
                  <FontAwesomeIcon icon={faTwitch} className="mr-2" />
                  Link Twitch Account
                </button>
              )}
              {change === "primary" && account.twitch && !account.banned && (
                <div className="space-y-2 text-sm text-gray-300">
                  <p>
                    Authorize your new streaming account on Twitch to replace
                    this connection. Your tracker token will stay active.
                  </p>
                  <button
                    disabled={busy || !!token}
                    className="rounded-md bg-[#772ce8] px-3 py-2 font-semibold text-white"
                  >
                    Continue to Twitch
                  </button>
                </div>
              )}
            </form>
            {account.twitch && (!account.banned || account.alt) && (
              <form
                method="post"
                action={
                  change === "remove"
                    ? "/api/twitch/alt/remove"
                    : "/api/twitch/alt/link"
                }
                className="space-y-3 px-6 py-4 text-sm"
              >
                <input type="hidden" name="returnTo" value={path} />
                <input type="hidden" name="uuid" value={account.uuid} />
                <input
                  type="hidden"
                  name="expectedPrimary"
                  value={account.twitch.id}
                />
                <input
                  type="hidden"
                  name="expectedAlt"
                  value={account.alt?.id ?? ""}
                />
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="font-semibold text-base">Alternate Twitch</h3>
                  <span className="text-xs text-gray-400">Optional</span>
                  {!account.alt && change !== "alt" && (
                    <button
                      type="button"
                      disabled={busy || !!token}
                      onClick={() => setChange("alt")}
                      className={connectionButton}
                    >
                      Add alt
                    </button>
                  )}
                </div>
                {account.alt && (
                  <div className="flex flex-wrap items-center gap-2">
                    <FontAwesomeIcon
                      icon={faTwitch}
                      className="text-purple-400"
                    />
                    <span className="break-all">
                      {account.alt.name || "Connected"}
                    </span>
                    {!account.banned && change !== "remove" && (
                      <button
                        type="button"
                        disabled={busy || !!token}
                        onClick={() => setChange("remove")}
                        className="ml-auto rounded-md bg-gray-700 px-3 py-1.5 text-red-300 hover:bg-gray-600 disabled:opacity-40"
                      >
                        Remove
                      </button>
                    )}
                  </div>
                )}
                {!account.banned &&
                  ((change === "alt" && !account.alt) ||
                    (change === "remove" && account.alt)) && (
                    <>
                      {change === "remove" ? (
                        <p className="text-gray-300">
                          Remove this alternate? Your primary channel, tracker
                          token and past runs will stay the same.
                        </p>
                      ) : (
                        <p className="text-gray-300">
                          Authorize the other channel you stream on. If Twitch
                          shows your primary, switch accounts first. This
                          channel can appear publicly with your Minecraft
                          profile.
                        </p>
                      )}
                      <div className="flex justify-end gap-4">
                        <button type="button" onClick={() => setChange(null)}>
                          Cancel
                        </button>
                        <button
                          type="submit"
                          disabled={busy || !!token}
                          className={
                            "rounded-md px-3 py-2 font-semibold disabled:opacity-40 " +
                            (change === "remove"
                              ? "bg-red-700 hover:bg-red-800"
                              : "bg-[#772ce8] hover:bg-[#6524c8]")
                          }
                        >
                          {change === "remove"
                            ? "Remove alternate"
                            : "Continue to Twitch"}
                        </button>
                      </div>
                    </>
                  )}
              </form>
            )}
            {!account.banned && (
              <section className="space-y-3 p-6 text-sm">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm sm:text-base font-semibold">
                    PaceMan Access Token
                  </h3>
                  {account.hasToken && (
                    <span className="whitespace-nowrap text-emerald-400">
                      ● Active
                    </span>
                  )}
                </div>
                {token ? (
                  <>
                    <p role="status" className="text-emerald-300">
                      Your access token is ready.
                    </p>
                    <div className="flex gap-2">
                      <input
                        aria-label="Access token"
                        readOnly
                        value={token}
                        onFocus={(e) => e.target.select()}
                        className="min-w-0 flex-1 rounded-md bg-gray-950 p-2 font-mono"
                      />
                      <button
                        onClick={copy}
                        className="rounded-md bg-purple-600 px-3 hover:bg-purple-700"
                      >
                        <FontAwesomeIcon icon={copied ? faCheck : faCopy} />{" "}
                        {copied ? "Copied!" : "Copy"}
                      </button>
                    </div>
                    <p className="text-gray-300">
                      Save this token in Jingle or PaceMan Tracker before
                      closing. It’s only shown once.
                    </p>
                    <button
                      onClick={() => dismiss(openTutorialModal)}
                      className="text-purple-300 hover:underline"
                    >
                      View setup tutorial
                    </button>
                  </>
                ) : confirm ? (
                  <>
                    <p className="text-amber-200">
                      Your current token will stop working immediately. You’ll
                      need to update it in Jingle or PaceMan Tracker.
                    </p>
                    <div className="flex justify-end gap-4">
                      <button disabled={busy} onClick={() => setConfirm(false)}>
                        Cancel
                      </button>
                      <button
                        disabled={busy}
                        onClick={() => submit()}
                        className={primary}
                      >
                        Replace Token
                      </button>
                    </div>
                  </>
                ) : (
                  <>
                    {!account.twitch && (
                      <p className="text-gray-300">
                        Link Twitch to enable live tracking and generate a
                        token.
                      </p>
                    )}
                    <button
                      disabled={busy || !account.twitch}
                      onClick={() =>
                        account.hasToken ? setConfirm(true) : submit()
                      }
                      className={primary + " w-full"}
                    >
                      <FontAwesomeIcon icon={faKey} />
                      {account.hasToken
                        ? "Generate New Token"
                        : "Generate Access Token"}
                    </button>
                  </>
                )}
              </section>
            )}
            <div className="p-4 text-center">
              <button
                disabled={busy}
                onClick={() => submit(true)}
                className="text-sm text-gray-400 hover:text-red-400"
              >
                Log Out
              </button>
            </div>
          </>
        )}
      </div>
    </dialog>
  );
}
