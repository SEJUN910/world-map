"use client";
import { useEffect, useRef, useState } from "react";

// The admin tab row: on a phone it scrolls sideways, so the open tab is scrolled into view and a
// fade on the right shows while more tabs sit past the edge.
export function AdminTabBar({ children }: { children: React.ReactNode }) {
  const ref = useRef<HTMLElement>(null);
  const [more, setMore] = useState(false);
  useEffect(() => {
    const nav = ref.current;
    if (!nav) return;
    const current = nav.querySelector<HTMLElement>('[aria-current="page"]');
    if (current) nav.scrollLeft = Math.max(0, current.offsetLeft - (nav.clientWidth - current.offsetWidth) / 2);
    const update = () => setMore(nav.scrollLeft + nav.clientWidth < nav.scrollWidth - 4);
    update();
    nav.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    return () => { nav.removeEventListener("scroll", update); window.removeEventListener("resize", update); };
  });
  return <nav ref={ref} className={`adm-tabs${more ? " has-more" : ""}`} aria-label="관리 메뉴">{children}</nav>;
}
