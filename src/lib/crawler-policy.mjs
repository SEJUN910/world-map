// Names are crawler product tokens, never a test for whether a user is trusted.
// Keep search (including OAI-SearchBot), ads review and social previews available.
const denied = ["GPTBot", "ClaudeBot", "meta-externalagent", "SemrushBot", "AhrefsBot"];
const crawler = new RegExp("\\b(?:" + denied.join("|") + ")\\b", "i");

export function blockedCrawler(agent) {
  return crawler.test(agent ?? "");
}

export function robotsRules(indexable) {
  if (!indexable) return ["User-agent: *", "Disallow: /"];
  // event identifies a distinct public page. Only suppress UI state and private routes.
  const variations = ["bounds", "sort", "view", "swipe", "page", "q", "from", "to"];
  return [
    "User-agent: *", "Allow: /", "Disallow: /me/", "Disallow: /admin", "Disallow: /api/", "Disallow: /auth/",
    ...variations.flatMap(name => ["Disallow: /*?" + name + "=", "Disallow: /*&" + name + "="]),
    "", ...denied.map(name => "User-agent: " + name), "Disallow: /",
  ];
}
