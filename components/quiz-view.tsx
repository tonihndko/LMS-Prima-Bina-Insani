import { optionLetter } from "@/lib/quiz";

type Question = { id: string; prompt: string; options: string[]; correctIndex: number };

// Lembar kuis untuk peserta. Kunci jawaban tidak pernah dikirim ke peramban di sini.
export function QuizSheet({ questions }: { questions: Pick<Question, "id" | "prompt" | "options">[] }) {
  return (
    <ol className="quiz-sheet">
      {questions.map((q, index) => (
        <li key={q.id} className="quiz-question">
          <fieldset>
            <legend><span className="quiz-number">Soal {index + 1}</span><span className="prose">{q.prompt}</span></legend>
            <div className="quiz-options">
              {q.options.map((option, i) => (
                <label key={i} className="quiz-option">
                  <input type="radio" name={"answer." + q.id} value={i} required />
                  <span className="quiz-letter" aria-hidden="true">{optionLetter(i)}</span>
                  <span>{option}</span>
                </label>
              ))}
            </div>
          </fieldset>
        </li>
      ))}
    </ol>
  );
}

// Pembahasan: jawaban peserta (bila ada) dibandingkan dengan kunci. Tanpa choices = tampilan kunci untuk pengajar.
// revealKey=false: peserta hanya melihat benar/salah, tanpa kunci (kunci dibuka setelah tenggat lewat).
export function QuizKey({ questions, choices, stats, revealKey = true, chosenLabel = "Jawaban peserta" }: {
  questions: Question[];
  choices?: number[];
  stats?: number[];
  revealKey?: boolean;
  chosenLabel?: string;
}) {
  return (
    <ol className="quiz-sheet">
      {questions.map((q, index) => {
        const chosen = choices?.[index];
        const right = chosen === q.correctIndex;
        return (
          <li key={q.id} className="quiz-question">
            <p className="quiz-legend">
              <span className="quiz-number">Soal {index + 1}</span>
              {choices && <span className={"status " + (right ? "status-done" : "status-late")}>{right ? "Benar" : "Salah"}</span>}
              {stats && <span className="muted small">{stats[index]}% peserta menjawab benar</span>}
            </p>
            <p className="prose">{q.prompt}</p>
            <ul className="quiz-options" aria-label={"Pilihan soal " + (index + 1)}>
              {q.options.map((option, i) => {
                const isKey = revealKey && i === q.correctIndex;
                const isChosen = i === chosen;
                const state = isKey || (isChosen && right) ? " is-key" : isChosen ? " is-wrong" : "";
                return (
                  <li key={i} className={"quiz-option" + state}>
                    <span className="quiz-letter" aria-hidden="true">{optionLetter(i)}</span>
                    <span>{option}</span>
                    <span className="quiz-tags">
                      {isChosen && <span className="muted small">{chosenLabel}</span>}
                      {isKey && <span className="small quiz-key-tag">Kunci</span>}
                    </span>
                  </li>
                );
              })}
            </ul>
          </li>
        );
      })}
    </ol>
  );
}
