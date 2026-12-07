// Aturan kuis pilihan ganda: membaca soal dari form pengajar dan menghitung nilai otomatis.
// Tanpa akses database, jadi bisa diuji langsung.

export const MAX_QUESTIONS = 50;
export const MIN_OPTIONS = 2;
export const MAX_OPTIONS = 6;

export type QuizQuestionInput = { prompt: string; options: string[]; correctIndex: number };

const letters = "ABCDEF";
export function optionLetter(index: number) {
  return letters[index] ?? String(index + 1);
}

// Form memakai kunci per soal (name="q"), lalu q.<kunci>.prompt, q.<kunci>.option (berulang) dan q.<kunci>.correct.
// Opsi kosong dibuang; kunci jawaban mengikuti opsi yang dipilih, bukan nomor urutnya.
export function readQuizQuestions(form: FormData): { questions: QuizQuestionInput[] } | { error: string } {
  const keys = form.getAll("q").map(String);
  if (!keys.length) return { error: "Tambahkan minimal satu soal." };
  if (keys.length > MAX_QUESTIONS) return { error: "Kuis maksimal " + MAX_QUESTIONS + " soal." };

  const questions: QuizQuestionInput[] = [];
  for (const [index, key] of keys.entries()) {
    const label = "Soal " + (index + 1);
    const prompt = String(form.get("q." + key + ".prompt") ?? "").trim();
    if (!prompt || prompt.length > 2000) return { error: label + ": isi pertanyaan (maks. 2.000 karakter)." };

    const raw = form.getAll("q." + key + ".option").map((value) => String(value).trim());
    const correctRaw = form.get("q." + key + ".correct");
    const correctRawIndex = correctRaw === null ? -1 : Number(correctRaw);
    const options: string[] = [];
    let correctIndex = -1;
    for (const [i, option] of raw.entries()) {
      if (!option) continue;
      if (option.length > 500) return { error: label + ": pilihan jawaban maksimal 500 karakter." };
      if (i === correctRawIndex) correctIndex = options.length;
      options.push(option);
    }
    if (options.length < MIN_OPTIONS || options.length > MAX_OPTIONS) {
      return { error: label + ": isi " + MIN_OPTIONS + "–" + MAX_OPTIONS + " pilihan jawaban." };
    }
    if (new Set(options.map((o) => o.toLowerCase())).size !== options.length) {
      return { error: label + ": ada pilihan jawaban yang sama." };
    }
    if (correctIndex < 0) return { error: label + ": pilih kunci jawaban dari pilihan yang sudah diisi." };
    questions.push({ prompt, options, correctIndex });
  }
  return { questions };
}

// Nilai 0–100, dibulatkan. Soal yang tidak dijawab dihitung salah.
export function scoreQuiz(questions: { correctIndex: number }[], choices: number[]) {
  const correct = questions.filter((question, i) => choices[i] === question.correctIndex).length;
  const total = questions.length;
  return { correct, total, score: total ? Math.round((correct / total) * 100) : 0 };
}

export function quizFeedback(correct: number, total: number) {
  return "Dinilai otomatis: benar " + correct + " dari " + total + " soal.";
}
