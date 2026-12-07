"use client";

import { useState } from "react";

type Row = { key: string; name: string; course: string; average: number };

const bands = [
  { id: "baik", label: "Baik", range: "≥80", tone: "done", test: (n: number) => n >= 80 },
  { id: "cukup", label: "Cukup", range: "60–79", tone: "waiting", test: (n: number) => n >= 60 && n < 80 },
  { id: "bantuan", label: "Perlu bantuan", range: "<60", tone: "late", test: (n: number) => n < 60 },
];

const R = 40, C = 2 * Math.PI * R;

// Panel donut kategori nilai per peserta (rata-rata nilainya di satu kelas). Klik potongan atau baris legenda
// untuk menampilkan peserta di kategori itu; klik lagi untuk menutup daftar. Potongan tumbuh saat muncul.
export function ScorePieFilter({ rows }: { rows: Row[] }) {
  const [selected, setSelected] = useState<string | null>(null);
  if (!rows.length) return null;
  const parts = bands.map((band) => ({ ...band, people: rows.filter((row) => band.test(row.average)) }));
  const toggle = (id: string) => setSelected((current) => (current === id ? null : id));
  let start = 0;
  const slices = parts.filter(({ people }) => people.length).map((part, i) => {
    const len = (part.people.length / rows.length) * C;
    const from = start;
    start += len;
    return { ...part, from, len, i };
  });
  const active = parts.find(({ id }) => id === selected);
  const pct = (n: number) => Math.round((n / rows.length) * 100);

  return (
    <>
      <div className="monitor-panel">
        <div className="monitor-panel-head"><span>Sebaran kategori</span><small>Per peserta</small></div>
        <figure className="chart score-donut">
          <div className="donut-wrap">
            <svg viewBox="0 0 108 108" width="120" height="120" role="group" aria-label="Sebaran peserta per kategori nilai. Pilih kategori untuk melihat pesertanya.">
              <circle cx="54" cy="54" r={R} className="donut-bg" />
              {slices.map(({ id, tone, from, len, i, label, people }) => (
                <circle key={id} cx="54" cy="54" r={R}
                  className={"donut-seg pie-" + tone + (selected && selected !== id ? " is-dim" : "") + (selected === id ? " is-picked" : "")}
                  style={{ strokeDasharray: `${Math.max(len - 1.5, 0.5)} ${C}`, strokeDashoffset: -from, animationDelay: 0.25 + i * 0.18 + "s" }}
                  transform="rotate(-90 54 54)" role="button" tabIndex={0} aria-pressed={selected === id}
                  aria-label={label + ": " + people.length + " peserta"} onClick={() => toggle(id)}
                  onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); toggle(id); } }} />
              ))}
            </svg>
            <div className="donut-center" aria-hidden="true"><strong>{rows.length}</strong><span>Peserta</span></div>
          </div>
          <figcaption className="legend-list">
            {parts.map(({ id, label, range, tone, people }) => (
              <button key={id} type="button" className={"legend-row" + (selected === id ? " is-picked" : "")} aria-pressed={selected === id} onClick={() => toggle(id)}>
                <span className="legend-left"><i className={"dot pie-bg-" + tone} aria-hidden="true" />{label} ({range})</span>
                <span className="legend-val">{people.length} <span>· {pct(people.length)}%</span></span>
              </button>
            ))}
          </figcaption>
        </figure>
        <p className="monitor-foot">Rata-rata nilai tiap kelas · Klik kategori untuk melihat nama</p>
      </div>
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
