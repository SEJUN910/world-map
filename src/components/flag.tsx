// A country's flag, round, next to its name. The files are flag-icons' square flags
// (public/flags, MIT, see public/flags/LICENSE), served from this site.
export function flagSrc(iso: string) { return `/flags/${iso.toLowerCase()}.svg`; }

export function Flag({ iso, size = 18, className = "" }: { iso: string; size?: number; className?: string }) {
  // eslint-disable-next-line @next/next/no-img-element -- a tiny static SVG, no optimisation to do
  return <img className={`flag ${className}`.trim()} src={flagSrc(iso)} width={size} height={size} alt="" loading="lazy" decoding="async" />;
}
