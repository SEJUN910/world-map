import type { Locale } from "@/lib/i18n";
import { COPY } from "@/lib/shop";

/** Luke's notes (the blog) until the first post: a warm card that says what is coming. */
export function NoteCard({ locale }: { locale: Locale }) {
  return <div className="cm-note-card">
    <span className="cm-note-card__mark" aria-hidden="true">
      <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round"><path d="M4 20h4L19 9a2.8 2.8 0 0 0-4-4L4 16v4Z" /><path d="M13.5 6.5l4 4" /></svg>
    </span>
    <div>
      <h3>{COPY.noteTitle[locale]}</h3>
      <p>{COPY.noteBody[locale]}</p>
    </div>
    <span className="cm-note-card__soon">{COPY.blogSoon[locale]}</span>
  </div>;
}
