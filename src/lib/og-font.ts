export type OgFont = { name: string; data: ArrayBuffer; weight: 400 | 700; style: "normal" };
/**
 * A Google Fonts subset holding just the card's characters. Loaded here, with a timeout,
 * instead of next/og's silent fallback, which draws empty boxes when the download fails.
 */
export async function googleFont(family: string, weight: 400 | 700, text: string): Promise<OgFont> {
  const css = await (await fetch(`https://fonts.googleapis.com/css2?family=${family.replace(/ /g, "+")}:wght@${weight}&text=${encodeURIComponent(text)}`, {
    // An old Safari user agent makes Google serve TTF, which the renderer reads (it cannot read WOFF2).
    headers: { "User-Agent": "Mozilla/5.0 (Macintosh; U; Intel Mac OS X 10_6_8; de-at) AppleWebKit/533.21.1 (KHTML, like Gecko) Version/5.0.5 Safari/533.21.1" },
    signal: AbortSignal.timeout(3000),
  })).text();
  const source = css.match(/src: url\((.+?)\) format\('(opentype|truetype)'\)/)?.[1];
  if (!source) throw new Error("No font in the stylesheet");
  const response = await fetch(source, { signal: AbortSignal.timeout(3000) });
  if (!response.ok) throw new Error(`Font download failed: ${response.status}`);
  return { name: family, data: await response.arrayBuffer(), weight, style: "normal" };
}
