"use client";

import { useRef, useState } from "react";
import { MAX_OPTIONS, MAX_QUESTIONS, MIN_OPTIONS, optionLetter, type QuizQuestionInput } from "@/lib/quiz";

type Draft = { key: number; prompt: string; options: string[]; correctIndex: number };

const blank = (key: number): Draft => ({ key, prompt: "", options: ["", "", "", ""], correctIndex: 0 });

// Penyusun soal pilihan ganda. Nilai dikirim lewat input biasa, dibaca di server oleh readQuizQuestions.
export function QuizBuilder({ initial }: { initial?: QuizQuestionInput[] }) {
  // Kunci awal 0..n-1 sama di server dan peramban (tanpa penghitung global), lalu soal baru melanjutkan dari n.
  const [questions, setQuestions] = useState<Draft[]>(() =>
    initial?.length ? initial.map((q, key) => ({ key, ...q, options: [...q.options] })) : [blank(0)]);
  const nextKey = useRef(Math.max(1, initial?.length ?? 0));

  const update = (key: number, change: (draft: Draft) => Draft) =>
    setQuestions((list) => list.map((q) => (q.key === key ? change(q) : q)));

  return (
    <div className="quiz-builder">
      {questions.map((q, index) => (
        <fieldset key={q.key} className="quiz-question-edit">
          <legend>Soal {index + 1}</legend>
          <input type="hidden" name="q" value={q.key} />
          <label>Pertanyaan
            <textarea name={"q." + q.key + ".prompt"} rows={2} maxLength={2000} required value={q.prompt}
              onChange={(e) => update(q.key, (d) => ({ ...d, prompt: e.target.value }))} />
          </label>
          <div className="quiz-options-edit" role="group" aria-label={"Pilihan jawaban soal " + (index + 1)}>
            <p className="muted small">Isi pilihan jawaban, lalu tandai satu kunci jawaban yang benar.</p>
            {q.options.map((option, i) => (
              <div key={i} className="quiz-option-edit">
                <label className="quiz-correct" title="Tandai sebagai kunci jawaban">
                  <input type="radio" name={"q." + q.key + ".correct"} value={i} checked={q.correctIndex === i}
                    onChange={() => update(q.key, (d) => ({ ...d, correctIndex: i }))} />
                  <span aria-hidden="true">{optionLetter(i)}</span>
                  <span className="sr-only">Kunci jawaban: pilihan {optionLetter(i)}</span>
                </label>
                <input name={"q." + q.key + ".option"} maxLength={500} value={option} aria-label={"Pilihan " + optionLetter(i)}
                  placeholder={"Pilihan " + optionLetter(i)} required={i < MIN_OPTIONS}
                  onChange={(e) => update(q.key, (d) => ({ ...d, options: d.options.map((o, j) => (j === i ? e.target.value : o)) }))} />
                {q.options.length > MIN_OPTIONS && (
                  <button type="button" className="button compact secondary" aria-label={"Hapus pilihan " + optionLetter(i)}
                    onClick={() => update(q.key, (d) => ({
                      ...d,
                      options: d.options.filter((_, j) => j !== i),
                      correctIndex: d.correctIndex === i ? 0 : d.correctIndex > i ? d.correctIndex - 1 : d.correctIndex,
                    }))}>×</button>
                )}
              </div>
            ))}
          </div>
          <div className="action-row">
            {q.options.length < MAX_OPTIONS && (
              <button type="button" className="button compact secondary"
                onClick={() => update(q.key, (d) => ({ ...d, options: [...d.options, ""] }))}>Tambah pilihan</button>
            )}
            {questions.length > 1 && (
              <button type="button" className="button compact secondary"
                onClick={() => setQuestions((list) => list.filter(({ key }) => key !== q.key))}>Hapus soal</button>
            )}
          </div>
        </fieldset>
      ))}
      {questions.length < MAX_QUESTIONS && (
        <button type="button" className="button secondary" onClick={() => { const key = nextKey.current++; setQuestions((list) => [...list, blank(key)]); }}>
          + Tambah soal
        </button>
      )}
    </div>
  );
}
