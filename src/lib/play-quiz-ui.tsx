"use client";

import { useState } from "react";
import type { Locale } from "./i18n";
import type { QuizKind, QuizQuestion } from "./play-quiz";
import { quizText, scoreQuiz } from "./play-quiz";
import "./play-quiz.css";

const copy = {
  country: quizText("오늘의 세계 도시 맞히기", "Today's world city quiz", "今日世界城市問答"),
  bible: quizText("오늘의 성경 지명 맞히기", "Today's Bible place quiz", "今日聖經地名問答"),
  countryIntro: quizText("도시 이름을 보고 어느 나라·지역에 있는지 맞혀 보세요. 답을 확인하면 축제 지도로 바로 갈 수 있어요.", "Match each city with its country or region. After answering, visit the event map.", "根據城市名稱選出國家或地區，答題後可直接前往節慶地圖。"),
  bibleIntro: quizText("성경의 장면을 읽고 어떤 장소인지 맞혀 보세요. 답마다 실제 본문 위치와 여정 지도를 만나 보세요.", "Read a Bible scene and choose the place. Each answer links to the map and passage.", "閱讀聖經場景並猜地點，每題皆可前往經文與旅程地圖。"),
  biblePrompt: quizText("어느 장소의 이야기일까요?", "Which place is described?", "這是哪個地方的故事？"),
  correct: quizText("정답이에요!", "Correct!", "答對了！"),
  wrong: quizText("아쉽지만 정답은", "The correct answer is", "正確答案是"),
  next: quizText("다음 문제", "Next question", "下一題"),
  finish: quizText("결과 보기", "See result", "查看結果"),
  result: quizText("오늘의 결과", "Today's result", "今日成績"),
  retry: quizText("다시 도전", "Try again", "再試一次"),
  share: quizText("결과 공유", "Share result", "分享成績"),
  copied: quizText("결과를 복사했어요.", "Result copied.", "已複製成績。"),
  shareFail: quizText("복사할 수 없어요. 아래 내용을 선택해 복사해 주세요.", "Copy the text below to share.", "請選取並複製下方文字。"),
  map: quizText("축제 지도 더 보기 →", "Explore festival map →", "探索節慶地圖 →"),
  journey: quizText("성경 여정 읽기 →", "Read Bible journey →", "閱讀聖經旅程 →"),
  empty: quizText("오늘 문제를 준비하지 못했어요.", "Today's quiz is unavailable.", "今日問答暫時無法提供。"),
  hub: quizText("다른 놀이 보기 →", "Explore more games →", "探索更多遊戲 →"),
};

function withLocale(path: string, locale: Locale) {
  const [base, hash] = path.split("#");
  return base + "?lang=" + locale + (hash ? "#" + hash : "");
}

export function QuizGame({ questions, day, locale, kind }: { questions: QuizQuestion[]; day: string; locale: Locale; kind: QuizKind }) {
  const [answers, setAnswers] = useState<string[]>([]);
  const [step, setStep] = useState(0);
  const [sharing, setSharing] = useState<"idle" | "copied" | "error">("idle");
  const tr = (key: keyof typeof copy) => copy[key][locale];
  const q = questions[step];
  const selected = answers[step];
  const finished = step >= questions.length;
  const score = scoreQuiz(questions, answers);
  const shareText = `${tr(kind)} · ${day}\n${score}/${questions.length} ${questions.map((question, i) => answers[i] === question.answer.id ? "🟩" : "⬜").join("")}`;
  async function share() {
    const url = new URL(location.pathname, location.origin);
    url.searchParams.set("lang", locale);
    try {
      if (navigator.share) { await navigator.share({ title: tr(kind), text: shareText, url: url.href }); return; }
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") return;
    }
    try { await navigator.clipboard.writeText(shareText + "\n" + url.href); setSharing("copied"); }
    catch { setSharing("error"); }
  }
  if (!questions.length) return <p className="play-panel">{tr("empty")}</p>;
  return <div className="play-quiz">
    {finished ? <section className="play-panel play-result" aria-live="polite">
      <div className="play-quiz-score" aria-label={`${score}/${questions.length}`}>{score}<small> / {questions.length}</small></div>
      <h2>{tr("result")}</h2>
      <div className="play-quiz-markers" aria-hidden="true">{questions.map((question, i) => <span key={question.id} data-correct={answers[i] === question.answer.id}>{answers[i] === question.answer.id ? "✓" : "·"}</span>)}</div>
      <p>{day}</p>
      <div className="play-quiz-actions">
        <button className="play-button" onClick={() => { setAnswers([]); setStep(0); setSharing("idle"); }}>{tr("retry")}</button>
        <button className="play-button" data-play-action="share" onClick={share}>{tr("share")}</button>
      </div>
      {sharing !== "idle" && <p role="status">{tr(sharing === "copied" ? "copied" : "shareFail")}</p>}
      {sharing === "error" && <textarea readOnly aria-label={tr("share")} value={shareText + "\n" + (typeof window === "undefined" ? "" : window.location.href)} />}
      <ol className="play-quiz-review">{questions.map(question => <li key={question.id}><a href={withLocale(question.destination,locale)}>{question.answer.label[locale]} →</a></li>)}</ol>
      <a className="play-link" href={withLocale(kind==="bible"?"/church/journeys":"/festivals",locale)}>{tr(kind==="bible"?"journey":"map").replace(" →","")} →</a>
    </section> : <section className="play-panel" key={q.id}>
      <div className="play-quiz-progress" aria-label={`${step + 1}/${questions.length}`}><span style={{ width: (step + 1) / questions.length * 100 + "%" }} /></div>
      <p className="play-kicker">{day} · {step + 1} / {questions.length}</p>
      <h2 className="play-quiz-question">{kind === "bible" ? tr("biblePrompt") : q.prompt[locale]}</h2>
      {kind === "bible" && <p className="play-quiz-scene">{q.prompt[locale]}</p>}
      {q.reference && <p className="play-quiz-ref">{q.reference[locale]}</p>}
      <div className="play-quiz-choices">{q.options.map((option, i) => <button type="button" key={option.id} className="play-quiz-choice" data-play-action="start" aria-disabled={!!selected} aria-pressed={selected === option.id} data-state={selected ? option.id === q.answer.id ? "correct" : selected === option.id ? "wrong" : "other" : undefined} onClick={() => setAnswers(prev => prev[step] ? prev : [...prev, option.id])}><span aria-hidden="true">{String.fromCharCode(65 + i)}</span>{option.label[locale]}</button>)}</div>
      {selected && <div className="play-quiz-feedback" role="status">
        <strong>{selected === q.answer.id ? tr("correct") : tr("wrong") + " " + q.answer.label[locale]}</strong>
        <p>{q.explanation[locale]}</p>
        <a className="play-link" href={withLocale(q.destination,locale)}>{tr(kind === "country" ? "map" : "journey")}</a>
        <button className="play-button" onClick={() => setStep(step + 1)}>{step === questions.length - 1 ? tr("finish") : tr("next")} →</button>
      </div>}
    </section>}
  </div>;
}
