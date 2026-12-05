import "dotenv/config";
import { hashPassword } from "better-auth/crypto";
import { db } from "../lib/db";
import { demoAccounts } from "../lib/demo";

async function seed() {
  const password = await hashPassword(demoAccounts.password);
  const [admin, teacher, student, partner] = await db.$transaction(
    [
      { email: demoAccounts.admin, name: "Dina Mahendra", role: "ADMIN" as const },
      { email: demoAccounts.teacher, name: "Rani Pratama", role: "TEACHER" as const },
      { email: demoAccounts.student, name: "Alya Putri" },
      { email: demoAccounts.partner, name: "Bima Saputra" },
    ].map(({ email, name, role }) =>
      db.user.upsert({ where: { email }, create: { email, name, role }, update: {} }),
    ),
  );

  await db.$transaction(
    [admin, teacher, student, partner].map(({ id }) =>
      db.account.upsert({
        where: { providerId_accountId: { providerId: "credential", accountId: id } },
        create: { providerId: "credential", accountId: id, userId: id, password },
        update: {},
      }),
    ),
  );

  const course = await db.course.findUnique({ where: { id: "dasar-analisis-data" } })
    ?? await db.course.create({
      data: {
        id: "dasar-analisis-data",
        title: "Dasar Analisis Data",
        description: "Latihan membaca data, merangkum temuan, dan menjelaskan hasil analisis.",
        teacherId: teacher.id,
        enrollments: { create: [student, partner].map(({ id }) => ({ studentId: id })) },
      },
    });

  const assignments = [
    {
      id: "distribusi-data",
      title: "Membaca distribusi data",
      instructions: "Jelaskan perbedaan rata-rata dan median. Berikan contoh saat median lebih mewakili data.",
    },
    {
      id: "data-kosong",
      title: "Memeriksa data kosong",
      instructions: "Tuliskan dua pemeriksaan awal untuk membedakan data kosong dari angka nol pada data aktivitas.",
    },
    {
      id: "grafik-mingguan",
      title: "Menafsirkan grafik mingguan",
      instructions: "Aktivitas tercatat turun dari 24 menjadi 12 interaksi. Jelaskan informasi tambahan yang diperlukan sebelum menafsirkan penurunan tersebut.",
    },
  ];

  await db.$transaction(
    assignments.map((assignment) =>
      db.assignment.upsert({
        where: { id: assignment.id },
        create: { ...assignment, courseId: course.id },
        update: {},
      }),
    ),
  );

  const submissions = [
    {
      assignmentId: "distribusi-data",
      studentId: student.id,
      answer: "Median lebih tahan terhadap nilai ekstrem. Pada pendapatan yang timpang, median lebih mewakili pendapatan tipikal.",
      score: 86,
      feedback: "Contohnya tepat. Tambahkan perhitungan singkat untuk memperkuat jawaban.",
      daysAgo: 12,
    },
    {
      assignmentId: "data-kosong",
      studentId: student.id,
      answer: "Periksa definisi kolom dan bandingkan nilai kosong dengan catatan dari sumber data.",
      daysAgo: 3,
    },
    {
      assignmentId: "distribusi-data",
      studentId: partner.id,
      answer: "Rata-rata menjumlahkan nilai dan membaginya dengan jumlah data.",
      daysAgo: 7,
    },
  ];

  // Tanggal kirim relatif terhadap waktu seed agar grafik "Pengumpulan 14 hari terakhir" selalu berisi.
  // Setiap seed hanya menggeser tanggal jawaban demo ini; jawaban, nilai, dan umpan balik tidak diubah.
  const daysAgo = (days: number) => new Date(Date.now() - days * 86_400_000);
  await db.$transaction(
    submissions.map(({ daysAgo: days, ...submission }) =>
      db.submission.upsert({
        where: {
          assignmentId_studentId: {
            assignmentId: submission.assignmentId,
            studentId: submission.studentId,
          },
        },
        create: { ...submission, submittedAt: daysAgo(days) },
        update: { submittedAt: daysAgo(days) },
      }),
    ),
  );
  // Data dummy prediksi dan keputusan agar kolom kelulusan di dasbor tidak kosong.
  // Versi model sengaja sama dengan model tiruan, sehingga halaman menandainya sebagai bukan model asli.
  // Fitur ditulis manual sesuai data demo di atas, karena lib/evaluation hanya boleh dimuat di server Next.js.
  const modelVersion = "tiruan-aturan-v0";
  const day = (date: string) => new Date(date + "T09:00:00+07:00");
  const predictions = [
    {
      id: "demo-pred-alya-1", studentId: student.id, label: "DIPERTIMBANGKAN" as const, score: 0.66,
      features: { average_score: 86, submission_rate: 0.33, material_completion_rate: null }, createdAt: day("2026-11-20"),
    },
    {
      id: "demo-pred-alya-2", studentId: student.id, label: "LULUS" as const, score: 0.79,
      features: { average_score: 86, submission_rate: 0.67, material_completion_rate: null }, createdAt: day("2026-11-26"),
    },
    {
      id: "demo-pred-bima-1", studentId: partner.id, label: "TIDAK_LULUS" as const, score: 0.33,
      features: { average_score: null, submission_rate: 0.33, material_completion_rate: null }, createdAt: day("2026-11-26"),
    },
  ];
  await db.$transaction(
    predictions.map(({ id, ...prediction }) =>
      db.prediction.upsert({
        where: { id },
        create: { id, ...prediction, courseId: course.id, requestedById: teacher.id, modelVersion },
        update: {},
      }),
    ),
  );
  await db.evaluation.upsert({
    where: { id: "demo-eval-alya-1" },
    create: {
      id: "demo-eval-alya-1", courseId: course.id, studentId: student.id, teacherId: teacher.id,
      status: "DIPERTIMBANGKAN", predictionId: "demo-pred-alya-2", createdAt: day("2026-11-27"),
      reason: "Nilai bagus, tetapi latihan \"Menafsirkan grafik mingguan\" belum dikumpulkan. Ditinjau ulang setelah tenggat.",
    },
    update: {},
  });

  console.log("Data demo siap. Gunakan akun admin, pengajar, atau peserta di halaman masuk.");
}

seed().catch((error) => {
  console.error(error);
  process.exitCode = 1;
}).finally(() => db.$disconnect());
