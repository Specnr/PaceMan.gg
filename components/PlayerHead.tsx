"use client";

import { useState } from "react";
import Image from "next/image";

// FNV-1a hashes of the 8x8 RGBA pixels from the providers' fallback and
// Steve/Alex renders. Using decoded pixels ignores PNG encoding and render size.
const defaultHeadHashes = new Set([0x345876ac, 0x409ef961, 0xb78a4484]);

interface BackupHead {
  url: string;
  isDefault: boolean;
}

const backupRequests = new Map<string, Promise<BackupHead | undefined>>();

function isDefaultHead(image: HTMLImageElement) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 8;
  const context = canvas.getContext("2d");
  if (!context) return false;

  context.imageSmoothingEnabled = false;
  let data: Uint8ClampedArray;
  try {
    context.drawImage(image, 0, 0, 8, 8);
    data = context.getImageData(0, 0, 8, 8).data;
  } catch {
    return false;
  }
  let hash = 0x811c9dc5;
  for (let i = 0; i < data.length; i++) {
    hash = Math.imul(hash ^ data[i], 0x01000193);
  }
  return defaultHeadHashes.has(hash >>> 0);
}

function loadHead(url: string) {
  return new Promise<HTMLImageElement | undefined>((resolve) => {
    const image = new window.Image();
    image.crossOrigin = "anonymous";
    const timeout = window.setTimeout(() => finish(undefined), 3000);
    function finish(result: HTMLImageElement | undefined) {
      window.clearTimeout(timeout);
      image.onload = null;
      image.onerror = null;
      resolve(result);
    }

    image.onload = () => finish(image);
    image.onerror = () => finish(undefined);
    image.src = url;
  });
}

async function findBackupHead(uuid: string): Promise<BackupHead | undefined> {
  const dashed = uuid.replace(/^(.{8})(.{4})(.{4})(.{4})(.{12})$/, "$1-$2-$3-$4-$5");
  const urls = [
    `https://mc-api.io/render/FACE/${uuid}?size=8`,
    `https://mc-heads.net/avatar/${dashed}`,
  ];

  let firstDefault: string | undefined;
  for (const url of urls) {
    const image = await loadHead(url);
    if (!image) continue;
    if (!isDefaultHead(image)) return { url, isDefault: false };
    firstDefault ??= url;
  }
  return firstDefault ? { url: firstDefault, isDefault: true } : undefined;
}

function getBackupHead(uuid: string) {
  const pending = backupRequests.get(uuid);
  if (pending) return pending;

  const request = findBackupHead(uuid).finally(() => backupRequests.delete(uuid));
  backupRequests.set(uuid, request);
  return request;
}

interface Props {
  uuid: string;
  alt: string;
  width: number;
  height: number;
  className?: string;
}

export default function PlayerHead(props: Props) {
  const uuid = props.uuid.replace(/-/g, "").toLowerCase();
  return <PlayerHeadImage key={uuid} {...props} uuid={uuid} />;
}

function PlayerHeadImage({ uuid, alt, width, height, className }: Props) {
  const primary = `https://mc-heads.net/avatar/${uuid}`;
  const [src, setSrc] = useState<string | undefined>(
    /^[0-9a-f]{32}$/.test(uuid) ? primary : undefined
  );

  async function tryBackup(keepPrimary: boolean) {
    const backup = await getBackupHead(uuid).catch(() => undefined);
    if (backup && (!backup.isDefault || !keepPrimary)) {
      setSrc(backup.url);
    } else if (!keepPrimary) {
      setSrc(undefined);
    }
  }

  if (!src) {
    return (
      <span
        role="img"
        aria-label={alt}
        className={`inline-block bg-gray-700 ${className ?? ""}`}
        style={{ width, height }}
      />
    );
  }

  return (
    <Image
      alt={alt}
      src={src}
      width={width}
      height={height}
      className={className}
      crossOrigin="anonymous"
      unoptimized
      style={src.startsWith("https://mc-api.io") ? { imageRendering: "pixelated" } : undefined}
      onLoad={(event) => {
        if (src === primary && isDefaultHead(event.currentTarget)) void tryBackup(true);
      }}
      onError={() => {
        if (src === primary) void tryBackup(false);
        else setSrc(undefined);
      }}
    />
  );
}
