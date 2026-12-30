"use client";

import { createContext, useContext, type ReactNode } from "react";

type GuideLink = { id: string; title: string; href: string };
type Links = { links: GuideLink[]; destination: Pick<GuideLink, "title" | "href"> | null };
const GuideContext = createContext<Links>({ links: [], destination: null });

export function EventGuideProvider({ links, destination, children }: Links & { children: ReactNode }) {
  return <GuideContext.Provider value={{ links, destination }}>{children}</GuideContext.Provider>;
}

export function EventGuideLinks({ id }: { id?: string }) {
  const { links, destination } = useContext(GuideContext);
  const matches = links.filter(link => link.id === id);
  if (!matches.length && destination) return <a className="event-guide-back" href={destination.href}>{destination.title} →</a>;
  return matches.map(link =>
    <a key={link.href} className="event-guide-back" href={link.href}>{link.title} →</a>);
}
