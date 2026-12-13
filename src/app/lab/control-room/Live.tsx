"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

function relative(ms: number) {
  const m = Math.round(ms / 60000);
  if (m < 1) return "just now";
  if (m < 60) return `${m} min ago`;
  const h = Math.round(m / 60);
  if (h < 48) return `${h} h ago`;
  return `${Math.round(h / 24)} d ago`;
}

/** Relative time that keeps itself current. Renders the UTC clock time until it mounts, so server and client agree. */
export function Ago({ iso }: { iso: string }) {
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    setNow(Date.now());
    const t = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(t);
  }, []);
  const clock = `${iso.slice(11, 16)} UTC`;
  return (
    <time dateTime={iso} title={`${iso.slice(0, 10)} ${clock}`}>
      {now === null ? clock : relative(now - Date.parse(iso))}
    </time>
  );
}

/** Re-fetches the page's data every minute while the tab is visible. The server still caches GitHub for 5 minutes. */
export function AutoRefresh() {
  const router = useRouter();
  useEffect(() => {
    const t = setInterval(() => {
      if (document.visibilityState === "visible") router.refresh();
    }, 60_000);
    return () => clearInterval(t);
  }, [router]);
  return null;
}
