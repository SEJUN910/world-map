"use client";

import { createContext, useContext, type ReactNode } from "react";

type GuideLink = { id: string; title: string; href: string };
const GuideContext = createContext<GuideLink[]>([]);

export function EventGuideProvider({ links, children }: { links: GuideLink[]; children: ReactNode }) {
  return <GuideContext.Provider value={links}>{children}</GuideContext.Provider>;
}

export function EventGuideLinks({ id }: { id: string }) {
  const links = useContext(GuideContext);
  return links.filter(link => link.id === id).map(link =>
    <a key={link.href} className="event-guide-back" href={link.href}>{link.title} →</a>);
}
