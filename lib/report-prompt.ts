// ============================================================================
// PROMPT LAPORAN KELULUSAN (Gemini)
// Status: USULAN SEMENTARA, belum disepakati dengan Elsa (pemilik Gemini).
// Semua isi prompt dan templat cadangan ada di file ini saja; ubah di sini bila prompt final berubah.
// ============================================================================

export type ReportInput = {
  studentName: string;
  courseTitle: string;
  teacherName: string;
  // Alasan keputusan Lulus dari pengajar.
  decisionReason: string;
  averageScore: number | null;
  submitted: number;
  assignmentCount: number;
  materialsDone: number;
  materialCount: number;
  // Nilai per latihan yang sudah dinilai, urut dari awal kelas.
  scores: { title: string; score: number }[];
};

const fmtScores = (scores: ReportInput["scores"]) =>
  scores.length ? scores.map(({ title, score }) => `- ${title}: ${score}/100`).join("\n") : "- (belum ada latihan yang dinilai)";

export function buildReportPrompt(input: ReportInput) {
  return `Anda membantu pengajar LMS Prima Bina Insani menulis laporan kelulusan untuk peserta pelatihan.
Tulis dalam Bahasa Indonesia yang baku, hangat, dan profesional, ditujukan langsung kepada peserta (pakai "Anda").

Aturan:
- Hanya gunakan data di bawah. Jangan mengarang nilai, kegiatan, atau prestasi lain.
- Panjang 120 sampai 200 kata, tiga paragraf, teks biasa tanpa Markdown, tanpa judul, tanpa salam pembuka seperti "Halo".
- Paragraf 1: ucapan selamat atas kelulusan kelas dan ringkasan capaian (nilai rata-rata, latihan, materi).
- Paragraf 2: kekuatan yang terlihat dari nilai dan alasan keputusan pengajar.
- Paragraf 3: satu atau dua saran pengembangan yang realistis, lalu penutup singkat.

Data peserta:
Nama: ${input.studentName}
Kelas: ${input.courseTitle}
Pengajar: ${input.teacherName}
Status: Lulus (dikonfirmasi pengajar)
Alasan pengajar: ${input.decisionReason}
Rata-rata nilai latihan: ${input.averageScore ?? "belum ada"}
Latihan dikumpulkan: ${input.submitted} dari ${input.assignmentCount}
Materi diselesaikan: ${input.materialsDone} dari ${input.materialCount}
Nilai per latihan:
${fmtScores(input.scores)}`;
}

// Cadangan bila Gemini tidak tersedia (tanpa kunci, gagal, atau waktu habis), agar alur tetap berjalan.
export function templateReport(input: ReportInput) {
  const best = [...input.scores].sort((a, b) => b.score - a.score)[0];
  const average = input.averageScore === null ? "" : ` dengan rata-rata nilai latihan ${input.averageScore}`;
  return [
    `Selamat, ${input.studentName}. Anda dinyatakan lulus kelas ${input.courseTitle}${average}. ` +
      `Anda mengumpulkan ${input.submitted} dari ${input.assignmentCount} latihan dan menyelesaikan ${input.materialsDone} dari ${input.materialCount} materi.`,
    `Catatan pengajar: ${input.decisionReason}` + (best ? ` Hasil terbaik Anda ada pada latihan "${best.title}" dengan nilai ${best.score}.` : ""),
    `Pertahankan kebiasaan belajar yang konsisten dan terus latih materi yang masih terasa sulit agar kemampuan Anda makin matang. Terima kasih atas usaha Anda selama kelas ini.`,
  ].join("\n\n");
}
