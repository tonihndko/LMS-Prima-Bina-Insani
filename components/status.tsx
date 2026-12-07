type StatusSubmission = { score: number | null; submittedAt?: Date } | null | undefined;

export function Status({ submission, dueAt = null }: { submission?: StatusSubmission; dueAt?: Date | null }) {
  if (!submission) {
    return dueAt && dueAt < new Date()
      ? <span className="status status-late">Lewat tenggat</span>
      : <span className="status status-new">Belum dikumpulkan</span>;
  }
  const late = dueAt && submission.submittedAt && submission.submittedAt > dueAt;
  return (
    <span className="status-group">
      {submission.score === null
        ? <span className="status status-waiting">Menunggu diperiksa</span>
        : <span className="status status-done">Sudah diperiksa</span>}
      {late && <span className="status status-late">Terlambat</span>}
    </span>
  );
}

export function KindBadge({ kind }: { kind: "TUGAS" | "KUIS" }) {
  return <span className={"kind-badge kind-" + kind.toLowerCase()}>{kind === "KUIS" ? "Kuis" : "Tugas"}</span>;
}
