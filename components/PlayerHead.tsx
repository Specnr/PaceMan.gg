"use client";

import Image from "next/image";
import { useEffect, useState } from "react";
import useSWR from "swr";

import { type Profile, headSource, liveLookup, lookup } from "./playerProfiles";

export function usePlayerProfile(uuid?: string, live = false) {
  const id = uuid?.replace(/-/g, "").toLowerCase();
  const { data, error } = useSWR(
    id && /^[a-f0-9]{32}$/.test(id)
      ? (["minecraft-profile", id, live] as const)
      : null,
    ([, playerId, active]) => (active ? liveLookup : lookup)(playerId),
    {
      refreshInterval: (profile) =>
        profile?.pending ? 5000 : live || !profile?.username ? 60000 : 900000,
      dedupingInterval: 4000,
      errorRetryInterval: 30000,
    },
  );
  if (!data && error && id && /^[a-f0-9]{32}$/.test(id)) {
    return { id, username: null, texture: null, pending: false };
  }
  return data;
}

interface Props {
  profile?: Profile;
  alt: string;
  width: number;
  height: number;
  className?: string;
  hideUntilLoaded?: boolean;
}

export default function PlayerHead({
  profile,
  alt,
  width,
  height,
  className,
  hideUntilLoaded = false,
}: Props) {
  const src = headSource(profile);
  const [loaded, setLoaded] = useState<string>();
  const [failed, setFailed] = useState<string>();
  useEffect(() => {
    if (!failed) return;
    const retry = setTimeout(() => setFailed(undefined), 15000);
    return () => clearTimeout(retry);
  }, [failed]);
  if (!src || failed === src) {
    return (
      <span
        role="img"
        data-head-pending={!profile || undefined}
        aria-label={alt}
        className={`inline-block ${hideUntilLoaded ? "invisible" : "bg-gray-700"} ${className ?? ""}`}
        style={{ width, height }}
      />
    );
  }
  return (
    <Image
      alt={alt}
      src={src}
      referrerPolicy="no-referrer"
      width={width}
      height={height}
      className={className}
      unoptimized
      loading={hideUntilLoaded ? "eager" : undefined}
      style={{
        imageRendering: "pixelated",
        visibility: hideUntilLoaded && loaded !== src ? "hidden" : undefined,
      }}
      data-head-pending={loaded !== src || undefined}
      onLoad={() => setLoaded(src)}
      onError={() => setFailed(src)}
    />
  );
}
