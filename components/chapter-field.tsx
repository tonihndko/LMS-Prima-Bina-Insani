// Isian bab: teks bebas dengan saran dari bab yang sudah ada di kelas.
export function ChapterField({ chapters, defaultValue }: { chapters: string[]; defaultValue?: string | null }) {
  return (
    <label>
      Bab <span className="muted">(opsional)</span>
      <input name="chapter" list="chapter-options" maxLength={80} defaultValue={defaultValue ?? ""} placeholder="Contoh: Bab 1 · Pengantar" />
      <datalist id="chapter-options">{chapters.map((chapter) => <option key={chapter} value={chapter} />)}</datalist>
    </label>
  );
}
