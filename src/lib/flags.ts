import type { CountryCode } from "./countries";

// Round flags for the home globe's country badges (src/components/event-map.tsx), drawn for a
// 100×100 circle. Simplified so they stay recognisable at about 30 px.

/** Points of a star: `count` tips, `outer`/`inner` radii, around (cx, cy). */
function star(cx: number, cy: number, count: number, outer: number, inner: number) {
  const points: string[] = [];
  for (let index = 0; index < count * 2; index++) {
    const radius = index % 2 ? inner : outer;
    const angle = (Math.PI * index) / count - Math.PI / 2;
    points.push(`${(cx + radius * Math.cos(angle)).toFixed(2)},${(cy + radius * Math.sin(angle)).toFixed(2)}`);
  }
  return points.join(" ");
}

/** One trigram of the Korean flag: three bars, `broken` says which are split (top to bottom). */
function trigram(angle: number, broken: [boolean, boolean, boolean]) {
  const bars = broken.map((split, row) => {
    const y = -6 + row * 5;
    return split
      ? `<rect x="-8" y="${y}" width="7" height="3.4"/><rect x="1" y="${y}" width="7" height="3.4"/>`
      : `<rect x="-8" y="${y}" width="16" height="3.4"/>`;
  }).join("");
  return `<g transform="rotate(${angle} 50 50) translate(50 13)">${bars}</g>`;
}

const FLAGS: Record<CountryCode, string> = {
  kr: `<rect width="100" height="100" fill="#fff"/>`
    + `<g transform="rotate(33.7 50 50)"><path d="M26 50a24 24 0 0 1 48 0z" fill="#cd2e3a"/><path d="M26 50a24 24 0 0 0 48 0z" fill="#0047a0"/>`
    + `<circle cx="38" cy="50" r="12" fill="#cd2e3a"/><circle cx="62" cy="50" r="12" fill="#0047a0"/></g>`
    + `<g fill="#000">${trigram(-56.3, [false, false, false])}${trigram(56.3, [true, false, true])}${trigram(123.7, [true, true, true])}${trigram(-123.7, [false, true, false])}</g>`,
  tw: `<rect width="100" height="100" fill="#fe0000"/><rect width="56" height="54" fill="#000095"/>`
    + `<polygon points="${star(28, 27, 12, 17, 10)}" fill="#fff"/><circle cx="28" cy="27" r="9" fill="#000095"/><circle cx="28" cy="27" r="7.5" fill="#fff"/>`,
  fr: `<rect width="34" height="100" fill="#002654"/><rect x="34" width="32" height="100" fill="#fff"/><rect x="66" width="34" height="100" fill="#ce1126"/>`,
  // The white bauhinia: five petals swirled around the centre, a small red star on each.
  hk: `<rect width="100" height="100" fill="#de2910"/><g fill="#fff">${[0, 1, 2, 3, 4].map((petal) => `<ellipse cx="55" cy="33" rx="9" ry="16" transform="rotate(${petal * 72} 50 50) rotate(-28 55 33)"/>`).join("")}</g>`
    + `<g fill="#de2910">${[0, 1, 2, 3, 4].map((petal) => `<polygon points="${star(53, 31, 5, 3.2, 1.3)}" transform="rotate(${petal * 72} 50 50)"/>`).join("")}</g>`,
  // Red, white, blue (double width), white, red.
  th: `<rect width="100" height="100" fill="#a51931"/><rect y="16.7" width="100" height="66.6" fill="#f4f5f8"/><rect y="33.3" width="100" height="33.4" fill="#2d2a4a"/>`,
  // Blue over red, a white triangle at the hoist with the eight-rayed sun and three stars
  // (the triangle is shortened so it reads inside the round crop).
  ph: `<rect width="100" height="50" fill="#0038a8"/><rect y="50" width="100" height="50" fill="#ce1126"/><polygon points="0,0 58,50 0,100" fill="#fff"/>`
    + `<g fill="#fcd116"><circle cx="20" cy="50" r="6"/>${[0, 1, 2, 3, 4, 5, 6, 7].map((ray) => `<polygon points="20,37 18.4,43.5 21.6,43.5" transform="rotate(${ray * 45} 20 50)"/>`).join("")}`
    + `<polygon points="${star(9, 14, 5, 4.5, 1.8)}"/><polygon points="${star(9, 86, 5, 4.5, 1.8)}"/><polygon points="${star(45, 50, 5, 4.5, 1.8)}"/></g>`,
  // Thirteen stripes and a blue canton over the top seven; the fifty stars become a 5×4 grid
  // of small stars so they still read at about 30 px.
  us: `<rect width="100" height="100" fill="#fff"/>${[0, 2, 4, 6, 8, 10, 12].map((stripe) => `<rect y="${(stripe * 100 / 13).toFixed(2)}" width="100" height="${(100 / 13).toFixed(2)}" fill="#b22234"/>`).join("")}`
    + `<rect width="46" height="${(700 / 13).toFixed(2)}" fill="#3c3b6e"/>`
    + `<g fill="#fff">${[0, 1, 2, 3].flatMap((row) => [0, 1, 2, 3, 4].map((col) => `<polygon points="${star(7 + col * 8.5, 8 + row * 12, 5, 2.8, 1.1)}"/>`)).join("")}</g>`,
  jp: `<rect width="100" height="100" fill="#fff"/><circle cx="50" cy="50" r="27" fill="#bc002d"/>`,
  vn: `<rect width="100" height="100" fill="#da251d"/><polygon points="${star(50, 52, 5, 30, 12)}" fill="#ffcd00"/>`,
  de: `<rect width="100" height="33.4" fill="#000"/><rect y="33.3" width="100" height="33.4" fill="#dd0000"/><rect y="66.6" width="100" height="33.4" fill="#ffce00"/>`,
  // The Union Flag without the counterchange of the red diagonals (too fine at about 30 px).
  gb: `<rect width="100" height="100" fill="#012169"/><path d="M0,0 100,100 M100,0 0,100" stroke="#fff" stroke-width="18"/><path d="M0,0 100,100 M100,0 0,100" stroke="#c8102e" stroke-width="6"/>`
    + `<path d="M50,0 v100 M0,50 h100" stroke="#fff" stroke-width="30"/><path d="M50,0 v100 M0,50 h100" stroke="#c8102e" stroke-width="18"/>`,
  // Red over white, the crescent and five stars moved in from the hoist so they stay inside the circle.
  sg: `<rect width="100" height="50" fill="#ef3340"/><rect y="50" width="100" height="50" fill="#fff"/><circle cx="34" cy="26" r="13" fill="#fff"/><circle cx="39" cy="26" r="12" fill="#ef3340"/>`
    + `<g fill="#fff">${[0, 1, 2, 3, 4].map((tip) => { const angle = (Math.PI * 2 * tip) / 5 - Math.PI / 2; return `<polygon points="${star(48 + 7 * Math.cos(angle), 26 + 7 * Math.sin(angle), 5, 2.6, 1)}"/>`; }).join("")}</g>`,
};

/** The country's round flag as an SVG document (100×100, clipped to a circle). */
export function roundFlagSvg(code: CountryCode): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><defs><clipPath id="c"><circle cx="50" cy="50" r="50"/></clipPath></defs><g clip-path="url(#c)">${FLAGS[code]}</g></svg>`;
}

