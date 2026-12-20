import assert from "node:assert/strict";
import { test } from "node:test";
import { readFile } from "node:fs/promises";
import ts from "typescript";
const compile = source => `data:text/javascript;base64,${Buffer.from(ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } }).outputText).toString("base64")}`;
// The request schema in churches.ts needs zod, which these helpers do not: a stand-in that
// accepts any chain of calls is enough to load the module.
const zod = compile("const any: any = new Proxy(function () {}, { get: () => any, apply: () => any }); export const z = any;");
const { churchLayerKind, nearestChurches, NEARBY_CHURCH_KM } = await import(compile((await readFile(new URL("../src/lib/churches.ts", import.meta.url), "utf8")).replace('"zod"', JSON.stringify(zod))));

test("festival maps show named churches in church map countries, dots in dot countries, none elsewhere", () => {
  for (const code of ["kr", "tw", "fr"]) assert.equal(churchLayerKind(code), "full");
  for (const code of ["ph", "jp"]) assert.equal(churchLayerKind(code), "dots");
  for (const code of ["us", "th", "hk", "xx"]) assert.equal(churchLayerKind(code), null);
});

test("nearby churches: nearest first, three at most, none beyond 10 km", () => {
  const seoulCityHall = { latitude: 37.5663, longitude: 126.9779 };
  const churches = [
    { id: "far", latitude: 37.70, longitude: 126.9779 },     // about 15 km north
    { id: "c", latitude: 37.5900, longitude: 126.9779 },     // about 2.6 km
    { id: "a", latitude: 37.5670, longitude: 126.9779 },     // about 80 m
    { id: "d", latitude: 37.6200, longitude: 126.9779 },     // about 6 km
    { id: "b", latitude: 37.5663, longitude: 126.9900 },     // about 1.1 km
  ];
  const near = nearestChurches(churches, seoulCityHall);
  assert.deepEqual(near.map(church => church.id), ["a", "b", "c"]);
  assert.ok(near[0].km < 0.1 && near[2].km < 3);
  assert.deepEqual(nearestChurches(churches, seoulCityHall, 10).map(church => church.id), ["a", "b", "c", "d"]);
  assert.ok(nearestChurches(churches, seoulCityHall, 10).every(church => church.km <= NEARBY_CHURCH_KM));
  assert.deepEqual(nearestChurches(churches, { latitude: 35.1, longitude: 129.0 }), []);
});
