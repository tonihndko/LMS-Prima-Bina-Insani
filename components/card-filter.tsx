"use client";

import { useEffect, useRef, useState } from "react";

// Menyaring baris (tbody tr atau [data-filter-row]) di dalam kartu berdasarkan teksnya.
// ponytail: menyaring di DOM yang sudah dirender; pindah ke query server bila datanya sudah ribuan baris.
export function CardFilter({ label, children }: { label: string; children: React.ReactNode }) {
  const [query, setQuery] = useState("");
  const [empty, setEmpty] = useState(false);
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const words = query.toLowerCase().split(/\s+/).filter(Boolean);
    const rows = box.current?.querySelectorAll<HTMLElement>("tbody tr, [data-filter-row]") ?? [];
    let shown = 0;
    rows.forEach((row) => {
      const text = (row.textContent ?? "").toLowerCase();
      row.hidden = !words.every((word) => text.includes(word));
      if (!row.hidden) shown++;
    });
    setEmpty(words.length > 0 && shown === 0);
  }, [query]);

  return (
    <div className="card-filter" ref={box}>
      <input
        type="search"
        className="card-filter-input"
        value={query}
        onChange={(event) => setQuery(event.target.value)}
        placeholder={label}
        aria-label={label}
      />
      {children}
      {empty && <p className="empty" role="status">Tidak ada yang cocok dengan “{query}”.</p>}
    </div>
  );
}
