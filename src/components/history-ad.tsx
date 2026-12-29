"use client";

import { useEffect, useRef } from "react";

type Props = { client: string; slot: string; label: string };

export function HistoryAd({ client, slot, label }: Props) {
  const element = useRef<HTMLModElement>(null);
  useEffect(() => {
    const ad = element.current;
    if (!ad || location.hostname !== "lukearound.com" || navigator.doNotTrack === "1" ||
        (navigator as Navigator & { globalPrivacyControl?: boolean }).globalPrivacyControl) return;
    if (ad.dataset.requested || ad.dataset.adsbygoogleStatus) return;
    ad.dataset.requested = "true";
    if (!document.getElementById("history-ad-loader")) {
      const script = document.createElement("script");
      script.id = "history-ad-loader";
      script.async = true;
      script.crossOrigin = "anonymous";
      script.src = "https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=" + client;
      document.head.appendChild(script);
    }
    const host = window as Window & { adsbygoogle?: object[] };
    (host.adsbygoogle ??= []).push({});
  }, [client]);
  return <aside className="history-ad" aria-label={label}>
    <span>{label}</span>
    <ins ref={element} className="adsbygoogle" style={{ display: "block" }}
      data-ad-client={client} data-ad-slot={slot} data-ad-format="auto" data-full-width-responsive="true" />
  </aside>;
}
