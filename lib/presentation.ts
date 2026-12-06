const formatter = new Intl.DateTimeFormat("id-ID", {
  timeZone: "Asia/Jakarta",
  dateStyle: "medium",
  timeStyle: "short",
});

export function displayDate(date: Date) {
  return formatter.format(date) + " WIB";
}

const inputFormatter = new Intl.DateTimeFormat("sv-SE", {
  timeZone: "Asia/Jakarta",
  year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit",
});

// Nilai untuk <input type="datetime-local">, dalam WIB.
export function toJakartaInput(date: Date | null) {
  return date ? inputFormatter.format(date).replace(" ", "T") : "";
}

// Input datetime-local tidak membawa zona waktu; semua tenggat dibaca sebagai WIB (UTC+7, tanpa DST).
export function parseJakartaInput(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value)) return null;
  const date = new Date(value + ":00+07:00");
  return Number.isNaN(date.getTime()) ? null : date;
}

export function isLate(submittedAt: Date, dueAt: Date | null) {
  return dueAt !== null && submittedAt > dueAt;
}

export function coursePath(courseId: string) {
  return "/kelas/" + courseId;
}

export function assignmentPath(courseId: string, assignmentId: string) {
  return coursePath(courseId) + "/latihan/" + assignmentId;
}

export function lastNDays(n: number) {
  const today = new Date();
  return Array.from({ length: n }, (_, index) => {
    const day = new Date(today);
    day.setDate(today.getDate() - (n - 1 - index));
    day.setHours(0, 0, 0, 0);
    return day;
  });
}

// Gambar sampul kartu kelas per kategori, dipilih dari kata kunci judul. Foto dari Unsplash (Unsplash License), disimpan di public/kelas.
const coverSets: [RegExp, [string, string][]][] = [
  [/analisis|data/i, [["1551288049-bebda4e38f71", "Dasbor grafik analisis data di layar"], ["1460925895917-afdab827c52f", "Laptop menampilkan grafik dan diagram"], ["1504868584819-f8e8b4b6d7e3", "Laptop dengan visualisasi data"]]],
  [/statistik/i, [["1543286386-713bdd548da4", "Grafik garis di atas meja dengan penggaris"], ["1526628953301-3e589a6a8b74", "Layar berisi angka dan grafik statistik"], ["1551288049-bebda4e38f71", "Dasbor grafik di layar"]]],
  [/administrasi|perkantoran/i, [["1586282391129-76a6df230234", "Papan klip formulir di samping laptop"], ["1450101499163-c8848c66ca85", "Menandatangani dokumen kantor"], ["1542744173-8e7e53415bb0", "Rapat tim di ruang kantor"]]],
  [/akuntansi|keuangan/i, [["1554224155-6726b3ff858f", "Dokumen keuangan dan kalkulator"], ["1450101499163-c8848c66ca85", "Mengisi dokumen"], ["1600880292203-757bb62b4baf", "Dua rekan kerja merayakan hasil"]]],
  [/desain|grafis/i, [["1626785774573-4b799315345d", "Ikon aplikasi desain di meja kerja"], ["1561070791-2526d30994b5", "Palet warna dan sketsa desain"], ["1558655146-9f40138edfeb", "Menggambar dengan pena digital di tablet"]]],
  [/marketing|pemasaran/i, [["1557838923-2985c318be48", "Huruf kayu bertuliskan digital marketing"], ["1432888498266-38ffec3eaf0a", "Merancang strategi pemasaran di meja"], ["1563986768609-322da13575f3", "Mengelola media sosial dari laptop dan ponsel"]]],
  [/jaringan|komputer/i, [["1544197150-b99a580bb7a8", "Kabel jaringan di switch"], ["1558494949-ef010cbdcc31", "Rak server dengan kabel"], ["1517694712202-14dd9538aa97", "Laptop berisi kode"]]],
  [/pemrograman|program|coding/i, [["1555066931-4365d14bab8c", "Kode program di layar laptop"], ["1517694712202-14dd9538aa97", "Laptop berisi kode di meja"], ["1611224923853-80b023f02d71", "Catatan tempel to do, doing, done"]]],
];
const defaultCovers: [string, string][] = [["1542744173-8e7e53415bb0", "Suasana kelas pelatihan"], ["1600880292203-757bb62b4baf", "Dua peserta bekerja sama"]];

export function courseScenes(title: string) {
  const set = coverSets.find(([pattern]) => pattern.test(title))?.[1] ?? defaultCovers;
  return set.map(([id, alt]) => ({ src: "/kelas/unsplash-" + id + ".jpg", alt }));
}

export const NO_CHAPTER = "Tanpa bab";

// Kelompokkan per bab. Urutan bab mengikuti item paling awal di bab itu; item tanpa bab di akhir.
export function byChapter<T extends { chapter: string | null; createdAt: Date }>(items: T[]): [string, T[]][] {
  const groups = new Map<string, T[]>();
  for (const item of [...items].sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime())) {
    const key = item.chapter || NO_CHAPTER;
    groups.set(key, [...(groups.get(key) ?? []), item]);
  }
  return [...groups].sort(([a], [b]) => Number(a === NO_CHAPTER) - Number(b === NO_CHAPTER));
}
