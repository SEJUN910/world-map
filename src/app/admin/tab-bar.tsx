"use client";
import { useEffect, useRef, useState } from "react";

// The admin tab row: on a phone it scrolls sideways, so the open tab is scrolled into view and a
// fade on the right shows while more tabs sit past the edge.
// The open tab is centred only when it changes: the fade's state update re-renders the bar, and
// centring on every render snapped the row back while it was being swiped.
export function AdminTabBar({ current, children }: { current: string; children: React.ReactNode }) {
  const ref = useRef<HTMLElement>(null);
  const [more, setMore] = useState(false);
  useEffect(() => {
    const nav = ref.current;
    const tab = nav?.querySelector<HTMLElement>('[aria-current="page"]');
    if (nav && tab) nav.scrollLeft = Math.max(0, tab.offsetLeft - (nav.clientWidth - tab.offsetWidth) / 2);
  }, [current]);
  useEffect(() => {
    const nav = ref.current;
    if (!nav) return;
    const update = () => setMore(nav.scrollLeft + nav.clientWidth < nav.scrollWidth - 4);
    update();
    nav.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    return () => { nav.removeEventListener("scroll", update); window.removeEventListener("resize", update); };
  }, []);
  return <nav ref={ref} className={`adm-tabs${more ? " has-more" : ""}`} aria-label="관리 메뉴">{children}</nav>;
}
