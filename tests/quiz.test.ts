import { describe, expect, it } from "vitest";
import { readQuizQuestions, scoreQuiz } from "@/lib/quiz";

function quizForm(questions: { prompt: string; options: string[]; correct?: number }[]) {
  const form = new FormData();
  questions.forEach((q, key) => {
    form.append("q", String(key));
    form.set("q." + key + ".prompt", q.prompt);
    q.options.forEach((option) => form.append("q." + key + ".option", option));
    if (q.correct !== undefined) form.set("q." + key + ".correct", String(q.correct));
  });
  return form;
}

describe("membaca soal kuis dari form pengajar", () => {
  it("membuang pilihan kosong dan kunci tetap menunjuk pilihan yang dipilih", () => {
    const result = readQuizQuestions(quizForm([{ prompt: "Ibu kota Jawa Barat?", options: ["Jakarta", "", "Bandung", ""], correct: 2 }]));
    expect(result).toEqual({ questions: [{ prompt: "Ibu kota Jawa Barat?", options: ["Jakarta", "Bandung"], correctIndex: 1 }] });
  });

  it("menolak kunci jawaban pada pilihan kosong", () => {
    const result = readQuizQuestions(quizForm([{ prompt: "Soal", options: ["A", "B", ""], correct: 2 }]));
    expect(result).toMatchObject({ error: expect.stringContaining("kunci jawaban") });
  });

  it("menolak soal dengan kurang dari dua pilihan atau pilihan kembar", () => {
    expect(readQuizQuestions(quizForm([{ prompt: "Soal", options: ["A", ""], correct: 0 }]))).toHaveProperty("error");
    expect(readQuizQuestions(quizForm([{ prompt: "Soal", options: ["Ya", "ya"], correct: 0 }]))).toHaveProperty("error");
    expect(readQuizQuestions(new FormData())).toHaveProperty("error");
  });
});

describe("nilai kuis otomatis", () => {
  const questions = [{ correctIndex: 0 }, { correctIndex: 2 }, { correctIndex: 1 }];
  it("menghitung persentase benar, dibulatkan", () => {
    expect(scoreQuiz(questions, [0, 2, 0])).toEqual({ correct: 2, total: 3, score: 67 });
    expect(scoreQuiz(questions, [0, 2, 1])).toEqual({ correct: 3, total: 3, score: 100 });
  });
  it("soal tidak dijawab dihitung salah", () => {
    expect(scoreQuiz(questions, [-1, -1, -1]).score).toBe(0);
  });
});
