import assert from "node:assert/strict";
import { test } from "node:test";
import { readFile } from "node:fs/promises";
import ts from "typescript";
const compile = source => `data:text/javascript;base64,${Buffer.from(ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } }).outputText).toString("base64")}`;
const file = name => readFile(new URL(`../src/lib/${name}.ts`, import.meta.url), "utf8");
const data = compile(await file("play-history-data"));
const { validHistoryDate, shiftHistoryDate, historyToday, historyOnDate, historyDateFromHash, historyEvents } = await import(compile((await file("play-history")).replace('"./play-history-data"', JSON.stringify(data))));
test("calendar date validation handles leap days, invalid dates and bounds", () => {
  assert.equal(validHistoryDate("2024-02-29"), true);
  for (const s of ["2027-02-29","2027-04-31","2027-1-01","2027-13-01","2027-01-00","0999-01-01",null]) assert.equal(validHistoryDate(s),false);
  assert.equal(shiftHistoryDate("2024-02-28",1),"2024-02-29");
  assert.equal(shiftHistoryDate("2024-03-01",-1),"2024-02-29");
  assert.equal(shiftHistoryDate("2027-12-31",1),"2028-01-01");
  assert.equal(shiftHistoryDate("9999-12-31",1),"9999-12-31");
  assert.equal(historyToday(new Date("2027-01-01T15:00:00Z")), "2027-01-02");
});
test("exact dates match across years; other days in month are separate; empty data is safe", () => {
  assert.equal(historyOnDate("2027-04-05").exact[0].date,"1885-04-05");
  assert.equal(historyOnDate("2027-04-04").exact.length,0);
  assert.equal(historyOnDate("2027-04-04").nearby[0].date,"1885-04-05");
  assert.deepEqual(historyOnDate("2024-02-29",[]), { exact:[], nearby:[] });
  assert.deepEqual(historyOnDate("2027-02-31"), { exact:[], nearby:[] });
  assert.equal(historyDateFromHash("#date=2024-02-29"),"2024-02-29");
  assert.equal(historyDateFromHash("#date=2027-02-29"),null);
});
test("every entry has a valid exact date explicitly present in a published country history, a matching citation, valid route and 3 locales", async () => {
  const read = path => readFile(new URL(`../content/church-history/${path}.json`,import.meta.url),"utf8").then(JSON.parse);
  const countries = await read("countries");
  assert.equal(new Set(historyEvents.map(e => e.date.slice(5,7))).size,12);
  for (const entry of historyEvents) {
    assert.equal(validHistoryDate(entry.date),true);
    const country = await read(entry.iso);
    assert.equal(country.status,"published");
    const event = country.events[entry.sourceEvent];
    const [y,m,d] = entry.date.split("-").map(Number);
    assert.ok(event.text.ko.includes(`${m}월 ${d}일`));
    assert.ok(y >= event.from && y <= (event.to ?? event.from), `${entry.date} is in the historical event year range`);
    assert.ok(event.sources.includes(entry.sourceId));
    const ref = country.sources.find(s => s.id === entry.sourceId);
    assert.equal(entry.source.url,ref.url);
    assert.equal(new URL(entry.source.url).protocol,"https:");
    assert.equal(entry.path,"/church/"+countries.find(c=>c.iso===entry.iso).slug);
    const occurrence = country.events.slice(0,entry.sourceEvent+1).filter(e => e.from === event.from).length;
    assert.equal(entry.anchor, "event-"+entry.iso+"-"+(event.id ?? (occurrence === 1 ? event.from : event.from+"-"+occurrence)));
    for (const locale of ["ko","en","zh-TW"]) { assert.ok(entry.title[locale]); assert.ok(entry.description[locale]); }
  }
});
