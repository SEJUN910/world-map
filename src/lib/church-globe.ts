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
  /** Has a published history (coloured on the globe). */
  history: boolean;
  /** Korea, Taiwan, France: the church map tab (their dots lead there). */
  churches?: string;
};
