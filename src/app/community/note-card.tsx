import type { Locale } from "@/lib/i18n";
import { COPY } from "@/lib/shop";

/** Luke's notes (the blog) until the first post: a pull quote between two rules. */
export function NoteCard({ locale }: { locale: Locale }) {
  return <figure className="cm-quote">
    <blockquote>{COPY.noteBody[locale]}</blockquote>
    <figcaption>{COPY.noteTitle[locale]} · {COPY.blogSoon[locale]}</figcaption>
  </figure>;
}
