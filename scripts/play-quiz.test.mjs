import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { countryQuiz, bibleQuiz, quizDay, dailySelection, scoreQuiz } from "../src/lib/play-quiz.ts";

const journeys = JSON.parse(readFileSync(new URL("../content/church-history/journeys.json", import.meta.url), "utf8"));
const day = "2027-01-14";

test("daily selection is deterministic, unique and not a fixed ordering", () => {
  const pool = Array.from({length:20}, (_,i) => i);
  const a = dailySelection(pool, day);
  assert.deepEqual(a, dailySelection(pool, day));
  assert.equal(new Set(a).size, 5);
  assert.notDeepEqual(a, dailySelection(pool, "2027-01-15"));
  assert.equal(quizDay(new Date("2027-01-13T15:00:00Z")), "2027-01-14");
});

test("country quiz options are valid, fully translated, and map to existing country routes", () => {
  const routes = new Set(["/korea","/japan","/taiwan","/france","/thailand","/philippines","/usa","/uk","/germany","/vietnam"]);
  for (const d of [day, "2027-01-15", "2027-05-01"]) {
    const quiz = countryQuiz(d);
    assert.equal(quiz.length,5);
    for (const q of quiz) {
      assert.equal(q.options.length,4);
      assert.equal(q.options.filter(x=>x.id===q.answer.id).length,1);
      assert.ok(routes.has(q.destination));
      for (const loc of ["ko","en","zh-TW"]) assert.ok(q.prompt[loc] && q.explanation[loc] && q.options.every(o=>o.label[loc]));
    }
    assert.equal(scoreQuiz(quiz,quiz.map(q=>q.answer.id)),5);
    assert.equal(scoreQuiz(quiz,[]),0);
  }
});

test("Bible quiz maps each scene to exact source stop, unique localized choices and destination", () => {
  for (const day of ["2027-01-14","2027-01-15","2027-02-05","2027-12-31"]) {
    const quiz = bibleQuiz(day, journeys);
    assert.equal(quiz.length,5);
    for (const q of quiz) {
      const [slug,index] = q.id.split(":");
      const stop = journeys.find(j=>j.slug===slug).stops[Number(index)];
      assert.equal(q.destination, "/church/journeys/" + slug + "#map-" + (Number(index)+1));
      assert.deepEqual(q.prompt, stop.text);
      assert.deepEqual(q.answer.label,stop.name);
      assert.ok(Object.values(q.reference).every(ref => ref.includes(stop.ref)));
      assert.equal(q.options.length,4);
      assert.equal(new Set(q.options.map(o=>o.label.en)).size,4);
      assert.equal(q.options.filter(o=>o.id===q.answer.id).length,1);
    }
    assert.equal(scoreQuiz(quiz,quiz.map(q=>q.answer.id)),5);
    assert.equal(scoreQuiz(quiz,quiz.map(q=>q.options.find(o=>o.id!==q.answer.id).id)),0);
  }
});
