// Public identifiers only. Site verification and ad serving are independent.
export type AdSettings = { publisher?: string; slot?: string; approved?: boolean; consentReady?: boolean; cspReady?: boolean };
export const adSettings: AdSettings = {
  publisher: "ca-pub-6123419005308593",
  slot: process.env.NEXT_PUBLIC_ADSENSE_HISTORY_SLOT,
  approved: false,
  consentReady: false,
  cspReady: false,
};

export function publisherId(settings: AdSettings) {
  const id = settings.publisher?.trim();
  return id && /^ca-pub-\d{16}$/.test(id) ? id : null;
}

export function sellerRecord(settings: AdSettings) {
  const id = publisherId(settings);
  return id ? "google.com, " + id.slice(3) + ", DIRECT, f08c47fec0942fa0\n" : null;
}

// Only hand-selected long articles about education and translation. No automatic placements.
const eligible = new Set(["kr-manchuria-bible", "kr-incheon-ewha", "jp-doshisha", "jp-bible-translation", "de-luther-bible"]);
export function historyAd(slug: string, settings: AdSettings) {
  const client = publisherId(settings);
  const slot = settings.slot?.trim();
  if (!eligible.has(slug) || !client || !slot || !/^\d{10}$/.test(slot)) return null;
  if (!settings.approved || !settings.consentReady || !settings.cspReady) return null;
  return { client, slot };
}
