"use client";

import { useEffect } from "react";
import { useTranslations } from "./language-provider";
import { playSignal, PLAY_PATHS } from "@/lib/analytics-path";
import { sendFilter } from "@/lib/analytics-client";

/** Report only the first interaction class per game/session. No dates, answers, scores or URLs. */
export function PlayAnalyticsBridge() {
  const { locale } = useTranslations();
  useEffect(() => {
    const click = (event: MouseEvent) => {
      if (!(event.target instanceof Element)) return;
      const control = event.target.closest("button, a, [data-play-action]");
      if (!control || !control.closest("main")) return;
      const path = location.pathname;
      if (!PLAY_PATHS.some(candidate => candidate === path)) return;
      const action = control.getAttribute("data-play-action");
      let target = "";
      if (control instanceof HTMLAnchorElement) {
        const url = new URL(control.href, location.origin);
        if (url.origin === location.origin) target = url.pathname;
      }
      const signal = playSignal(path, action, target);
      if (signal) sendFilter(locale, "play", signal);
    };
    document.addEventListener("click", click, true);
    return () => document.removeEventListener("click", click, true);
  }, [locale]);
  return null;
}
