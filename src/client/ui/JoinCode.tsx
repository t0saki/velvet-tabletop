import React, { useEffect, useState, useSyncExternalStore } from 'react';
import type { LanNetworkInfo } from '../../shared/types.js';

const isLoopback = (host: string) => host === 'localhost' || host === '127.0.0.1' || host === '[::1]';

/**
 * The address the host picked because the automatic one did not work. Every QR code on this
 * device uses it, in this lobby and the next.
 */
const picked = {
  origin: null as string | null,
  listeners: new Set<() => void>(),
  subscribe: (fn: () => void) => {
    picked.listeners.add(fn);
    return () => picked.listeners.delete(fn);
  },
  get: () => picked.origin,
  set: (origin: string) => {
    picked.origin = origin;
    picked.listeners.forEach((fn) => fn());
  },
};

/** The address phones should open, and its QR code. */
export function useJoinLink(roomCode: string) {
  const [network, setNetwork] = useState<LanNetworkInfo | null>(null);
  const [automatic, setAutomatic] = useState(window.location.origin);
  const origin = useSyncExternalStore(picked.subscribe, picked.get) ?? automatic;
  const [qr, setQr] = useState<string | null>(null);
  const url = `${origin}/?room=${roomCode}`;

  useEffect(() => {
    let live = true;
    fetch('/api/network')
      .then((r) => r.json())
      .then((info: LanNetworkInfo) => {
        if (!live) return;
        setNetwork(info);
        // Somebody already reached this page through a LAN address: that one works, keep it.
        const configured = info.addresses[0]?.name === 'PUBLIC_URL';
        if (configured || isLoopback(window.location.hostname)) setAutomatic(info.primaryUrl);
      })
      .catch(() => {});
    return () => {
      live = false;
    };
  }, []);

  useEffect(() => {
    let live = true;
    fetch(`/api/qr?url=${encodeURIComponent(url)}`)
      .then((r) => r.json())
      .then((d: { dataUrl?: string }) => live && setQr(d.dataUrl ?? null))
      .catch(() => {});
    return () => {
      live = false;
    };
  }, [url]);

  return { url, qr, origin, setOrigin: picked.set, network, unreachable: isLoopback(new URL(url).hostname) };
}

export const QrImage: React.FC<{ qr: string | null; className?: string }> = ({ qr, className }) => (
  <div className={`aspect-square overflow-hidden rounded-xl bg-paper ${className ?? ''}`}>
    {qr && <img src={qr} alt="QR" className="h-full w-full" style={{ imageRendering: 'pixelated' }} />}
  </div>
);
