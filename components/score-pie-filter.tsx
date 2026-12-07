"use client";

import { useState } from "react";

type Row = { key: string; name: string; course: string; average: number };

const bands = [
  { id: "baik", label: "Baik", range: "≥80", tone: "done", test: (n: number) => n >= 80 },
  { id: "cukup", label: "Cukup", range: "60–79", tone: "waiting", test: (n: number) => n >= 60 && n < 80 },
  { id: "bantuan", label: "Perlu bantuan", range: "<60", tone: "late", test: (n: number) => n < 60 },
];

const point = (t: number) => [60 + 52 * Math.sin(2 * Math.PI * t), 60 - 52 * Math.cos(2 * Math.PI * t)].map((n) => Math.round(n * 100) / 100);

// Pie kategori nilai per peserta (rata-rata nilainya di satu kelas). Klik potongan atau label
// untuk menampilkan peserta di kategori itu; klik lagi untuk menutup daftar.
export function ScorePieFilter({ rows }: { rows: Row[] }) {
  const [selected, setSelected] = useState<string | null>(null);
  if (!rows.length) return null;
  const parts = bands.map((band) => ({ ...band, people: rows.filter((row) => band.test(row.average)) }));
  const toggle = (id: string) => setSelected((current) => (current === id ? null : id));
  let start = 0;
  const slices = parts.filter(({ people }) => people.length).map((part) => {
    const share = part.people.length / rows.length;
    const from = start;
    start += share;
    return { ...part, from, share };
  });
  const active = parts.find(({ id }) => id === selected);

  return (
    <>
      <figure className="chart score-pie">
        <svg viewBox="0 0 120 120" width="150" height="150" role="group" aria-label="Sebaran peserta per kategori nilai. Pilih kategori untuk melihat pesertanya.">
          {slices.map(({ id, tone, from, share, label, people }) => {
            const [x1, y1] = point(from);
            const [x2, y2] = point(from + share);
            const shape = slices.length === 1
              ? { as: "circle" as const }
              : { as: "path" as const, d: `M60 60 L${x1} ${y1} A52 52 0 ${share > 0.5 ? 1 : 0} 1 ${x2} ${y2} Z` };
            const props = {
              className: "pie-" + tone + (selected && selected !== id ? " is-dim" : "") + (selected === id ? " is-picked" : ""),
              role: "button", tabIndex: 0, "aria-pressed": selected === id,
              "aria-label": label + ": " + people.length + " peserta",
              onClick: () => toggle(id),
              onKeyDown: (e: React.KeyboardEvent) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); toggle(id); } },
            };
            return shape.as === "circle" ? <circle key={id} cx="60" cy="60" r="52" {...props} /> : <path key={id} d={shape.d} {...props} />;
          })}
        </svg>
        <figcaption className="pass-legend pie-legend">
          {parts.map(({ id, label, range, tone, people }) => (
            <button key={id} type="button" className={"pie-pick" + (selected === id ? " is-picked" : "")} aria-pressed={selected === id} onClick={() => toggle(id)}>
              <i className={"seg-" + tone} aria-hidden="true" />{label} ({range}) <strong>{people.length}</strong> · {Math.round((people.length / rows.length) * 100)}%
            </button>
          ))}
          <span className="muted small">Per peserta, dari rata-rata nilai di tiap kelas. Klik untuk melihat nama.</span>
        </figcaption>
      </figure>
      {active && (
        <div className="pie-list" role="region" aria-label={"Peserta kategori " + active.label}>
          <div className="pie-list-head">
            <strong><i className={"seg-" + active.tone} aria-hidden="true" /> {active.label} ({active.range}) · {active.people.length} peserta</strong>
            <button type="button" className="button compact secondary" onClick={() => setSelected(null)}>Tutup</button>
          </div>
          {active.people.length ? (
            <div className="table-wrap pie-list-table" tabIndex={0}>
              <table>
                <thead><tr><th scope="col">Peserta</th><th scope="col">Kelas</th><th scope="col">Rata-rata</th></tr></thead>
                <tbody>
                  {[...active.people].sort((a, b) => a.average - b.average || a.name.localeCompare(b.name, "id")).map((row) => (
                    <tr key={row.key}><td>{row.name}</td><td>{row.course}</td><td>{row.average}</td></tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : <p className="muted">Tidak ada peserta di kategori ini.</p>}
        </div>
      )}
    </>
  );
}
