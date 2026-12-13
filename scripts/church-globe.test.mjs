import assert from "node:assert/strict";
import { test } from "node:test";
import { existsSync, readFileSync } from "node:fs";
import ts from "typescript";
import { geoContains } from "d3-geo";
const compile = (source) => `data:text/javascript;base64,${Buffer.from(ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } }).outputText).toString("base64")}`;
const { labelPoint, SMALL_COUNTRIES } = await import(compile(readFileSync(new URL("../src/lib/church-globe.ts", import.meta.url), "utf8")));
const world = JSON.parse(readFileSync(new URL("../public/assets/world.json", import.meta.url), "utf8"));
const countries = JSON.parse(readFileSync(new URL("../content/church-history/countries.json", import.meta.url), "utf8"));
const contains = (polygon, point) => geoContains({ type: "Polygon", coordinates: polygon }, point);

test("every country's flag point is inside its own outline", () => {
  for (const shape of world.filter((candidate) => candidate.i)) {
    const polygons = shape.t === "Polygon" ? [shape.c] : shape.c;
    const point = labelPoint(polygons, contains);
    assert.ok(polygons.some((polygon) => contains(polygon, point)), `${shape.i} ${point}`);
  }
});

test("every country with a history page has a flag file", () => {
  for (const iso of new Set([...countries.map((country) => country.iso), "kr", "tw", "fr"])) {
    assert.ok(existsSync(new URL(`../public/flags/${iso}.svg`, import.meta.url)), iso);
  }
  assert.ok(Object.keys(SMALL_COUNTRIES).length > 0);
});
