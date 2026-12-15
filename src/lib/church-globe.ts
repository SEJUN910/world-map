// The /church globe (.omc/plans/church-globe.md). public/assets/world.json has an outline for most
// countries ("i" is the ISO code); the small ones it leaves out are shown as a dot at the capital.
// [longitude, latitude]. scripts/church-history.test.mjs checks every country has one or the other.
export const SMALL_COUNTRIES: Record<string, [number, number]> = {
  "ad": [1.52, 42.51], "ag": [-61.8, 17.07], "bb": [-59.55, 13.17], "bh": [50.56, 26.07], "cv": [-23.6, 15.05], "dm": [-61.37, 15.41],
  "fm": [158.2, 6.9], "gd": [-61.68, 12.12], "hk": [114.17, 22.32], "ki": [173.0, 1.42], "km": [43.33, -11.7], "kn": [-62.73, 17.3],
  "lc": [-60.98, 13.9], "li": [9.55, 47.15], "mc": [7.42, 43.74], "mh": [171.38, 7.1], "mo": [113.55, 22.17], "mt": [14.45, 35.9],
  "mu": [57.55, -20.25], "mv": [73.5, 4.17], "nr": [166.93, -0.53], "pw": [134.58, 7.5], "sc": [55.45, -4.62], "sg": [103.82, 1.35],
  "sm": [12.45, 43.94], "st": [6.73, 0.34], "to": [-175.2, -21.14], "tv": [179.2, -8.52], "va": [12.45, 41.9], "vc": [-61.2, 13.25],
  "ws": [-171.75, -13.83]
};

export type GlobeCountry = {
  iso: string;
  name: string;
  /** The country's page (its history; Korea, Taiwan and France also have the church map). */
  path: string;
  /** Continent (its colour on the globe). */
  continent: string;
  /** Has a published history (coloured on the globe). */
  history: boolean;
  /** Has church dots on the globe; where they lead: the church map tab (Korea, Taiwan, France) or the country's page. */
  churches?: string;
  /** Has the church map itself (Korea, Taiwan, France), not only dots. */
  explorer?: boolean;
};

/** One colour per continent: [calm, under the pointer]. Countries with a history take their continent's colour; the rest stay pale. */
export const CONTINENT_COLORS: Record<string, { name: string; base: string; active: string }> = {
  asia: { name: "아시아", base: "#f4a261", active: "#e07a2c" },
  europe: { name: "유럽", base: "#7fb3e8", active: "#3f86d6" },
  africa: { name: "아프리카", base: "#e9c46a", active: "#d4a017" },
  north_america: { name: "북중미", base: "#8fd19e", active: "#43a85c" },
  south_america: { name: "남미", base: "#e58a9b", active: "#d04a65" },
  oceania: { name: "오세아니아", base: "#b49ce6", active: "#7f5fd0" },
};
