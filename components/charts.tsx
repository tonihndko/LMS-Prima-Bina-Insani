const RADIUS = 52;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;

export function Donut({ value, total, label }: { value: number; total: number; label: string }) {
  const pct = total > 0 ? Math.round((value / total) * 100) : 0;
  const offset = CIRCUMFERENCE * (1 - pct / 100);
  return (
    <figure className="chart donut">
      <svg viewBox="0 0 120 120" width="120" height="120" aria-hidden="true">
        <circle className="donut-track" cx="60" cy="60" r={RADIUS} fill="none" strokeWidth="12" />
        <circle className="donut-value" cx="60" cy="60" r={RADIUS} fill="none" strokeWidth="12"
          strokeLinecap="round" strokeDasharray={CIRCUMFERENCE} strokeDashoffset={offset}
          transform="rotate(-90 60 60)" />
      </svg>
      <figcaption>
        <strong>{pct}%</strong>
        <span>{value}/{total}</span>
      </figcaption>
      <span className="sr-only">{`${label}: ${value} dari ${total} (${pct}%)`}</span>
    </figure>
  );
}

export function ScoreBars({ scores }: { scores: number[] }) {
  if (!scores.length) return null;
  const buckets = Array.from({ length: 10 }, () => 0);
  for (const score of scores) buckets[Math.min(9, Math.floor(score / 10))] += 1;
  const max = Math.max(...buckets);
  return (
    <figure className="chart bars">
      <svg viewBox="0 0 300 180" role="img" aria-label={`Distribusi ${scores.length} nilai`}>
        <defs>
          <pattern id="cb-hatch" width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(-45)">
            <rect width="7" height="7" fill="rgba(37, 99, 235, .06)" />
            <line className="bars-hatch-line" x1="0" y1="0" x2="0" y2="7" />
          </pattern>
        </defs>
        {[0, 0.5, 1].map((line) => (
          <line key={line} className="bars-grid" x1="0" x2="300"
            y1={20 + line * 140} y2={20 + line * 140} />
        ))}
        {buckets.map((count, index) => {
          const height = max ? (count / max) * 140 : 0;
          return (
            <g key={index}>
              <rect className={"bars-value" + (count === max ? " is-top" : "")} x={index * 30 + 4} y={160 - height}
                width="22" height={height} rx="11" />
              <text className="bars-label" x={index * 30 + 15} y={175} textAnchor="middle">
                {index * 10}
              </text>
            </g>
          );
        })}
      </svg>
      <figcaption>{`${scores.length} nilai terkumpul · tertinggi ${Math.max(...scores)}`}</figcaption>
    </figure>
  );
}

// Jumlah jawaban masuk per hari. Satu warna untuk satu deret; hari ini ditandai label, bukan warna lain.
export function ActivityBars({ counts, days }: { counts: number[]; days: Date[] }) {
  if (!counts.length) return null;
  const max = Math.max(...counts, 1);
  const width = 1100;
  const top = 20;
  const base = 112;
  const slot = width / counts.length;
  const bar = Math.min(24, slot * 0.4);
  const label = (day: Date) => day.toLocaleDateString("id-ID", { day: "numeric", month: "short" });
  const total = counts.reduce((sum, count) => sum + count, 0);
  return (
    <figure className="chart activity">
      <svg viewBox={`0 0 ${width} 136`} role="img"
        aria-label={`Pengumpulan ${total} jawaban dalam ${counts.length} hari, tertinggi ${max} per hari`}>
        {[0, 0.5, 1].map((line) => (
          <line key={line} className="activity-grid" x1="0" x2={width} y1={top + line * (base - top)} y2={top + line * (base - top)} />
        ))}
        {counts.map((count, index) => {
          const height = (count / max) * (base - top);
          const x = index * slot + (slot - bar) / 2;
          const today = index === counts.length - 1;
          return (
            <g key={index}>
              {count > 0
                ? <rect className="activity-bar" x={x} y={base - height} width={bar} height={height} rx="4" />
                : <rect className="activity-empty" x={x} y={base - 2} width={bar} height="2" rx="1" />}
              {count > 0 && <text className="activity-count" x={x + bar / 2} y={base - height - 6} textAnchor="middle">{count}</text>}
              {(index % 2 === 1 || today) && (
                <text className="activity-label" x={x + bar / 2} y="132" textAnchor="middle">{today ? "Hari ini" : label(days[index])}</text>
              )}
            </g>
          );
        })}
      </svg>
    </figure>
  );
}

type PassKey = "LULUS" | "TIDAK_LULUS";
export type PassCounts = Record<PassKey | "BELUM", number>;

const passParts: { key: keyof PassCounts; label: string; tone: string }[] = [
  { key: "LULUS", label: "Lulus", tone: "done" },
  { key: "TIDAK_LULUS", label: "Tidak Lulus", tone: "late" },
  { key: "BELUM", label: "Belum diputuskan", tone: "new" },
];

export function countPass(statuses: (PassKey | undefined | null)[]): PassCounts {
  const counts: PassCounts = { LULUS: 0, TIDAK_LULUS: 0, BELUM: 0 };
  for (const status of statuses) counts[status ?? "BELUM"] += 1;
  return counts;
}

// Batang bertumpuk keputusan pengajar. Label teks dan jumlah selalu tampil, jadi tidak bergantung pada warna.
export function PassStackBar({ counts, label }: { counts: PassCounts; label: string }) {
  const total = passParts.reduce((sum, { key }) => sum + counts[key], 0);
  const summary = passParts.map(({ key, label: name }) => name + " " + counts[key]).join(", ");
  return (
    <figure className="chart pass-stack">
      <div className="pass-bar" role="img" aria-label={label + ": " + (total ? summary : "belum ada peserta")}>
        {passParts.map(({ key, tone }) => counts[key] > 0 && (
          <span key={key} className={"seg seg-" + tone} style={{ flexGrow: counts[key] }} />
        ))}
      </div>
      <figcaption className="pass-legend">
        {passParts.map(({ key, label: name, tone }) => (
          <span key={key}><i className={"seg-" + tone} aria-hidden="true" />{name} <strong>{counts[key]}</strong></span>
        ))}
      </figcaption>
    </figure>
  );
}

// Perbandingan prediksi terbaru dengan keputusan terbaru, hanya untuk peserta yang memiliki keduanya.
export function AgreementTable({ pairs }: { pairs: { prediction: PassKey; decision: PassKey }[] }) {
  const keys = passParts.slice(0, 2);
  const agree = pairs.filter(({ prediction, decision }) => prediction === decision).length;
  if (!pairs.length) return <p className="muted">Belum ada peserta yang memiliki prediksi sekaligus keputusan pengajar.</p>;
  return (
    <div className="agreement">
      <p><strong>{agree} sama</strong> · <strong>{pairs.length - agree} berbeda</strong> dari {pairs.length} peserta yang memiliki prediksi dan keputusan.</p>
      <div className="table-wrap" tabIndex={0} role="region" aria-label="Tabel prediksi dibanding keputusan pengajar">
        <table className="matrix">
          <thead><tr><th scope="col">Prediksi ↓ / Keputusan →</th>{keys.map(({ key, label }) => <th scope="col" key={key}>{label}</th>)}</tr></thead>
          <tbody>
            {keys.map((row) => (
              <tr key={row.key}>
                <th scope="row">{row.label}</th>
                {keys.map((col) => {
                  const n = pairs.filter((pair) => pair.prediction === row.key && pair.decision === col.key).length;
                  return <td key={col.key} className={n ? (row.key === col.key ? "cell-agree" : "cell-differ") : undefined}>{n}</td>;
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function ProgressCell({ value, total }: { value: number; total: number }) {
  if (!total) return <span className="muted">–</span>;
  const pct = Math.round((value / total) * 100);
  return (
    <span className="progress-cell">
      <span className="progress-track" aria-hidden="true"><span style={{ width: pct + "%" }} /></span>
      <span title={pct + "%"}>{value} / {total}</span>
    </span>
  );
}

const scoreBands = [
  { label: "Baik", range: "≥80", tone: "done", test: (score: number) => score >= 80 },
  { label: "Cukup", range: "60–79", tone: "waiting", test: (score: number) => score >= 60 && score < 80 },
  { label: "Perlu bantuan", range: "<60", tone: "late", test: (score: number) => score < 60 },
];

// Jumlah peserta per kategori nilai untuk satu latihan. Klik kategori untuk melihat nama pesertanya.
export function ScoreBands({ scores }: { scores: { score: number; name: string }[] }) {
  if (!scores.length) return <span className="muted">Belum ada nilai</span>;
  const average = Math.round(scores.reduce((sum, { score }) => sum + score, 0) / scores.length);
  const bands = scoreBands.map((band) => ({ ...band, people: scores.filter(({ score }) => band.test(score)) }));
  return (
    <figure className="chart score-bands">
      <div className="score-bands-head">
        <div className="pass-bar" role="img" aria-label={bands.map(({ label, people }) => label + " " + people.length).join(", ")}>
          {bands.map(({ tone, people }) => people.length > 0 && (
            <span key={tone} className={"seg seg-" + tone} style={{ flexGrow: people.length }} />
          ))}
        </div>
        <span>rata-rata <strong>{average}</strong></span>
      </div>
      <figcaption className="pass-legend">
        {bands.map(({ label, range, tone, people }) => (
          <details key={tone}>
            <summary><i className={"seg-" + tone} aria-hidden="true" />{label} ({range}) <strong>{people.length}</strong></summary>
            {people.length
              ? <ul>{people.sort((a, b) => a.score - b.score).map(({ name, score }) => <li key={name}>{name} · {score}</li>)}</ul>
              : <p className="muted">Tidak ada peserta.</p>}
          </details>
        ))}
      </figcaption>
    </figure>
  );
}

// Pie sebaran kategori nilai (sama dengan ScoreBands). Label dan jumlah selalu tampil, jadi tidak bergantung pada warna.
export function ScorePie({ scores }: { scores: number[] }) {
  if (!scores.length) return null;
  const parts = scoreBands.map((band) => ({ ...band, count: scores.filter(band.test).length }));
  let start = 0;
  const slices = parts.filter(({ count }) => count > 0).map((part) => {
    const share = part.count / scores.length;
    const from = start;
    start += share;
    return { ...part, from, share };
  });
  const point = (t: number) => [60 + 52 * Math.sin(2 * Math.PI * t), 60 - 52 * Math.cos(2 * Math.PI * t)].map((n) => Math.round(n * 100) / 100);
  return (
    <figure className="chart score-pie">
      <svg viewBox="0 0 120 120" width="150" height="150" role="img"
        aria-label={"Sebaran " + scores.length + " nilai: " + parts.map(({ label, count }) => label + " " + count).join(", ")}>
        {slices.length === 1
          ? <circle cx="60" cy="60" r="52" className={"pie-" + slices[0].tone} />
          : slices.map(({ tone, from, share }) => {
            const [x1, y1] = point(from);
            const [x2, y2] = point(from + share);
            return <path key={tone} className={"pie-" + tone} d={`M60 60 L${x1} ${y1} A52 52 0 ${share > 0.5 ? 1 : 0} 1 ${x2} ${y2} Z`} />;
          })}
      </svg>
      <figcaption className="pass-legend pie-legend">
        {parts.map(({ label, range, tone, count }) => (
          <span key={tone}><i className={"seg-" + tone} aria-hidden="true" />{label} ({range}) <strong>{count}</strong> · {Math.round((count / scores.length) * 100)}%</span>
        ))}
      </figcaption>
    </figure>
  );
}
