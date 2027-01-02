import type { TripInput, TripInterest } from "./trip-finder";

// These are practical preference answers, not psychological types or scores.
export const TRIP_QUIZ_CHOICES = [
  ["outdoors", "food", "culture", "anything"],
  ["art", "music", "night", "anything"],
  ["family", "couple", "friends", "solo"],
  ["free", "prefer-free", "any"],
  ["transit", "car", "any"],
] as const;
export type QuizChoice = (typeof TRIP_QUIZ_CHOICES)[number][number];
export type QuizAnswers = Partial<Record<number, QuizChoice>>;

export function quizInterests(answers: QuizAnswers): TripInterest[] {
  const interests: TripInterest[] = [];
  for (const index of [0, 1] as const) {
    const answer = answers[index];
    const choices: readonly string[] = TRIP_QUIZ_CHOICES[index];
    if (answer && answer !== "anything" && choices.includes(answer)) {
      interests.push(answer as TripInterest);
    }
  }
  return interests.length ? interests : ["anything"];
}

// The caller only passes the current question's rendered answers. Guard them
// here too, keeping the input schema/ranking and data privacy rules unchanged.
export function applyTripQuizAnswer(input: TripInput, answers: QuizAnswers, question: number, value: QuizChoice): { input: TripInput; answers: QuizAnswers } | null {
  const choices: readonly string[] | undefined = TRIP_QUIZ_CHOICES[question];
  if (!choices?.includes(value)) return null;
  const next = { ...answers, [question]: value };
  if (question <= 1) return { input: { ...input, interests: quizInterests(next) }, answers: next };
  if (question === 2) return { input: { ...input, companion: value as TripInput["companion"] }, answers: next };
  if (question === 3) return { input: { ...input, budget: value as TripInput["budget"] }, answers: next };
  return { input: { ...input, transport: value as TripInput["transport"] }, answers: next };
}
