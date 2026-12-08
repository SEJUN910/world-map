// Checks every church history file (content/church-history/<iso>.json) and rewrites the list the
// site imports them from (src/lib/church-history-files.ts). Run after adding or changing a file:
//   node scripts/church-history-check.mjs
import { readdir, readFile, writeFile } from "node:fs/promises";
import { historyProblems, uncreditedImages } from "./church-history-lib.mjs";

const dir = new URL("../content/church-history/", import.meta.url);
const countries = JSON.parse(await readFile(new URL("countries.json", dir), "utf8"));
const known = new Set(countries.map((country) => country.iso));

let failed = 0;
const files = (await readdir(dir)).filter((name) => /^[a-z]{2}\.json$/.test(name)).sort();
const listed = [];
for (const name of files) {
  const iso = name.slice(0, 2);
  const problems = [];
  let file = null;
  try { file = JSON.parse(await readFile(new URL(name, dir), "utf8")); } catch (error) { problems.push(`not JSON: ${error.message}`); }
  if (!known.has(iso)) problems.push(`${iso} is not in countries.json`);
  if (file) {
    problems.push(...historyProblems(file, iso));
    for (const image of uncreditedImages(file)) problems.push(`${image}: no credit yet (node scripts/church-history-images.mjs ${iso})`);
  }
  if (problems.length) { failed++; console.log(`${name}:\n  ${problems.join("\n  ")}`); continue; }
  listed.push(iso);
}

const variable = (iso) => `file_${iso}`;
await writeFile(new URL("../src/lib/church-history-files.ts", import.meta.url), `// Written by scripts/church-history-check.mjs: the history files that passed its checks.
${listed.map((iso) => `import ${variable(iso)} from "../../content/church-history/${iso}.json";`).join("\n")}

export const HISTORY_FILES: Record<string, unknown> = { ${listed.map((iso) => `${iso}: ${variable(iso)}`).join(", ")} };
`, "utf8");
console.log(`${listed.length} of ${files.length} files pass; ${countries.length} countries in the list`);
if (failed) process.exitCode = 1;
