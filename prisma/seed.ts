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

  // Contoh kuis pilihan ganda (dinilai otomatis), satu bab dengan "Membaca distribusi data".
  await db.assignment.upsert({
    where: { id: "kuis-ukuran-pemusatan" },
    update: {},
    create: {
      id: "kuis-ukuran-pemusatan",
      courseId: course.id,
      kind: "KUIS",
      title: "Kuis ukuran pemusatan data",
      instructions: "Pilih satu jawaban yang paling tepat untuk setiap soal. Nilai muncul otomatis setelah jawaban dikirim.",
      questions: {
        create: [
          { position: 0, prompt: "Data penjualan: 3, 5, 5, 7, 30. Ukuran mana yang paling mewakili data ini?", options: ["Rata-rata", "Median", "Jumlah", "Nilai terbesar"], correctIndex: 1 },
          { position: 1, prompt: "Berapa median dari data 2, 4, 6, 8?", options: ["4", "5", "6", "20"], correctIndex: 1 },
          { position: 2, prompt: "Nilai yang paling sering muncul dalam data disebut…", options: ["Modus", "Median", "Rata-rata", "Jangkauan"], correctIndex: 0 },
        ],
      },
    },
  });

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

  await seedSimulation(teacher.id, password);
  console.log("Data demo siap. Gunakan akun admin, pengajar, atau peserta di halaman masuk.");
}

// Peserta simulasi agar dasbor, grafik, dan rekap kelulusan terlihat berisi.
// Semua nama fiktif. Acak dengan seed tetap, jadi isi sama di setiap mesin; seed ulang hanya menambah yang belum ada.
async function seedSimulation(raniId: string, password: string) {
  let state = 20261206;
  const rand = () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const between = (min: number, max: number) => Math.round(min + rand() * (max - min));
  const pick = <T,>(items: T[]) => items[Math.floor(rand() * items.length)];
  const daysAgo = (days: number) => new Date(Date.now() - days * 86_400_000);

  const hendra = await db.user.upsert({
    where: { email: "pengajar2@primecaps.test" },
    create: { email: "pengajar2@primecaps.test", name: "Hendra Wijaya", role: "TEACHER" },
    update: {},
  });
  await db.account.upsert({
    where: { providerId_accountId: { providerId: "credential", accountId: hendra.id } },
    create: { providerId: "credential", accountId: hendra.id, userId: hendra.id, password },
    update: {},
  });

  const courses = [
    { id: "dasar-analisis-data", teacherId: raniId, assignments: ["Merangkum data penjualan bulanan", "Membuat tabel pivot sederhana"],
      materials: ["Pengantar analisis data", "Ukuran pemusatan data", "Membaca grafik batang dan garis"] },
    { id: "sim-administrasi-perkantoran", title: "Administrasi Perkantoran", teacherId: raniId,
      description: "Surat-menyurat, pengarsipan, dan pengelolaan dokumen kantor.",
      assignments: ["Menyusun surat undangan rapat", "Membuat sistem arsip abjad", "Notulen rapat mingguan", "Agenda surat masuk dan keluar"],
      materials: ["Jenis surat dinas", "Tata cara pengarsipan", "Etika komunikasi kantor", "Mengelola agenda pimpinan"] },
    { id: "sim-akuntansi-komputer", title: "Akuntansi Komputer", teacherId: raniId,
      description: "Pencatatan transaksi dan laporan keuangan dengan aplikasi akuntansi.",
      assignments: ["Jurnal umum transaksi toko", "Buku besar dan neraca saldo", "Laporan laba rugi", "Rekonsiliasi kas kecil"],
      materials: ["Persamaan dasar akuntansi", "Jurnal dan buku besar", "Laporan keuangan sederhana", "Pengenalan aplikasi akuntansi"] },
    { id: "sim-desain-grafis", title: "Desain Grafis", teacherId: hendra.id,
      description: "Dasar komposisi, tipografi, dan pembuatan materi promosi.",
      assignments: ["Logo usaha kecil", "Poster acara kampus", "Konten media sosial tiga slide", "Kartu nama dua sisi"],
      materials: ["Prinsip komposisi", "Tipografi dasar", "Teori warna", "Menyiapkan berkas cetak"] },
    { id: "sim-digital-marketing", title: "Digital Marketing", teacherId: hendra.id,
      description: "Strategi pemasaran digital, konten, dan membaca metrik kampanye.",
      assignments: ["Profil target pelanggan", "Kalender konten satu bulan", "Analisis metrik kampanye", "Rencana iklan berbayar"],
      materials: ["Corong pemasaran", "Menulis konten yang menjual", "Metrik media sosial", "Dasar iklan berbayar"] },
    { id: "sim-teknik-komputer-jaringan", title: "Teknik Komputer dan Jaringan", teacherId: hendra.id,
      description: "Perakitan komputer, instalasi sistem operasi, dan jaringan lokal.",
      assignments: ["Daftar komponen rakitan PC", "Instalasi sistem operasi", "Pengalamatan IP kelas C", "Topologi jaringan kantor kecil"],
      materials: ["Komponen komputer", "Instalasi sistem operasi", "Dasar jaringan komputer", "Perangkat jaringan"] },
  ];

  const firstNames = ["Adi", "Ayu", "Bagus", "Citra", "Dewi", "Dimas", "Eka", "Fajar", "Fitri", "Gilang", "Hana", "Indah", "Intan", "Joko", "Kartika", "Lestari", "Maya", "Nanda", "Nur", "Oki", "Putri", "Rizky", "Sari", "Siti", "Taufik", "Tri", "Wahyu", "Wulan", "Yoga", "Yuni"];
  const lastNames = ["Anggraini", "Hidayat", "Kurniawan", "Lubis", "Maharani", "Nugroho", "Permata", "Rahmawati", "Santoso", "Setiawan", "Siregar", "Utami", "Wibowo", "Yulianti"];
  const students = Array.from({ length: 72 }, (_, i) => {
    const name = firstNames[i % firstNames.length] + " " + lastNames[(i * 5 + Math.floor(i / firstNames.length)) % lastNames.length];
    return { email: `sim${String(i + 1).padStart(2, "0")}@peserta.primecaps.test`, name };
  });
  await db.user.createMany({ data: students, skipDuplicates: true });
  const users = await db.user.findMany({ where: { email: { in: students.map(({ email }) => email) } }, orderBy: { email: "asc" } });

  for (const course of courses) {
    if (course.title) {
      await db.course.upsert({
        where: { id: course.id },
        create: { id: course.id, title: course.title, description: course.description!, teacherId: course.teacherId },
        update: {},
      });
    }
  }

  const assignments = courses.flatMap((course) => course.assignments.map((title, i) => ({
    id: `${course.id}-latihan-${i + 1}`, courseId: course.id, title,
    instructions: `Kerjakan latihan "${title}" sesuai materi pekan ini, lalu kirim jawaban beserta penjelasan singkat.`,
    createdAt: daysAgo(40 - i * 9), dueAt: daysAgo(33 - i * 9),
  })));
  const materials = courses.flatMap((course) => course.materials.map((title, i) => ({
    id: `${course.id}-materi-${i + 1}`, courseId: course.id, title,
    description: `Ringkasan dan contoh untuk topik ${title.toLowerCase()}.`, createdAt: daysAgo(42 - i * 9),
  })));
  await db.assignment.createMany({ data: assignments, skipDuplicates: true });
  await db.material.createMany({ data: materials, skipDuplicates: true });

  // Bab: materi ke-i dan latihan ke-i satu bab, dinamai dari judul materinya. Hanya mengisi yang masih kosong.
  const demoChapters: Record<string, number> = { "data-kosong": 1, "distribusi-data": 2, "kuis-ukuran-pemusatan": 2, "grafik-mingguan": 3 };
  for (const course of courses) {
    for (const [i, title] of course.materials.entries()) {
      const chapter = `Bab ${i + 1} · ${title}`;
      const demo = course.id === "dasar-analisis-data" ? Object.keys(demoChapters).filter((id) => demoChapters[id] === i + 1) : [];
      await db.material.updateMany({ where: { id: `${course.id}-materi-${i + 1}`, chapter: null }, data: { chapter } });
      await db.assignment.updateMany({ where: { id: { in: [`${course.id}-latihan-${i + 1}`, ...demo] }, chapter: null }, data: { chapter } });
    }
  }

  // Tiap peserta punya kemampuan tetap; kelas acak 1–2 per orang, kelas lama mendapat 12 peserta pertama.
  const tiers = [
    { upTo: 0.5, score: [80, 98], submit: 0.95, complete: 0.9, late: 0.1 },
    { upTo: 0.8, score: [65, 85], submit: 0.75, complete: 0.65, late: 0.25 },
    { upTo: 1, score: [40, 70], submit: 0.45, complete: 0.35, late: 0.45 },
  ];
  const enrollments: { courseId: string; studentId: string }[] = [];
  const submissions: { assignmentId: string; studentId: string; answer: string; submittedAt: Date; score: number | null; feedback: string | null }[] = [];
  const completions: { materialId: string; studentId: string; completedAt: Date }[] = [];
  const predictions: { id: string; courseId: string; studentId: string; requestedById: string; label: "LULUS" | "DIPERTIMBANGKAN" | "TIDAK_LULUS"; score: number; modelVersion: string; features: object; createdAt: Date }[] = [];
  const evaluations: { id: string; courseId: string; studentId: string; teacherId: string; status: "LULUS" | "DIPERTIMBANGKAN" | "TIDAK_LULUS"; reason: string; predictionId: string; createdAt: Date }[] = [];
  const followUps: { id: string; courseId: string; studentId: string; teacherId: string; note: string; status: "OPEN" | "DONE"; createdAt: Date }[] = [];
  const labels = ["LULUS", "DIPERTIMBANGKAN", "TIDAK_LULUS"] as const;
  const reasons = {
    LULUS: ["Nilai stabil dan latihan lengkap.", "Konsisten mengumpulkan tepat waktu dengan nilai baik.", "Materi tuntas dan hasil latihan memuaskan."],
    DIPERTIMBANGKAN: ["Nilai cukup, tetapi beberapa latihan terlambat.", "Masih ada latihan yang belum dikumpulkan. Ditinjau ulang setelah remedial.", "Materi belum tuntas, perlu konfirmasi kehadiran."],
    TIDAK_LULUS: ["Sebagian besar latihan belum dikumpulkan.", "Nilai di bawah batas minimal dan tidak hadir remedial.", "Tidak aktif sejak pekan ketiga."],
  };

  users.forEach((user, i) => {
    const roll = rand();
    const tier = tiers.find(({ upTo }) => roll < upTo) ?? tiers[2];
    const own = i < 12 ? [courses[0]] : [];
    const others = courses.slice(1);
    own.push(others[i % others.length]);
    if (rand() < 0.35) own.push(others[(i + 2) % others.length]);
    for (const course of own) {
      enrollments.push({ courseId: course.id, studentId: user.id });
      const courseAssignments = assignments.filter(({ courseId }) => courseId === course.id);
      const courseMaterials = materials.filter(({ courseId }) => courseId === course.id);
      const scores: number[] = [];
      let sent = 0;
      for (const assignment of courseAssignments) {
        if (rand() > tier.submit) continue;
        sent++;
        const late = rand() < tier.late;
        const due = assignment.dueAt.getTime();
        // Batasi ke "sekarang" agar tidak ada jawaban di masa depan.
        const submittedAt = new Date(Math.min(Date.now() - 3_600_000, due + (late ? between(1, 4) : -between(0, 5)) * 86_400_000 + between(1, 20) * 3_600_000));
        const graded = Date.now() - submittedAt.getTime() > 3 * 86_400_000 || rand() < 0.3;
        const score = graded ? between(tier.score[0], tier.score[1]) : null;
        if (score !== null) scores.push(score);
        submissions.push({
          assignmentId: assignment.id, studentId: user.id, submittedAt, score,
          answer: `Jawaban ${user.name} untuk "${assignment.title}".`,
          feedback: score === null ? null : score >= 80 ? "Bagus, pertahankan." : score >= 65 ? "Cukup. Perbaiki bagian analisis." : "Belum sesuai instruksi. Silakan pelajari ulang materinya.",
        });
      }
      let done = 0;
      for (const material of courseMaterials) {
        if (rand() > tier.complete) continue;
        done++;
        completions.push({ materialId: material.id, studentId: user.id, completedAt: new Date(material.createdAt.getTime() + between(1, 6) * 86_400_000) });
      }
      // Fitur dan label mengikuti mockPredict di lib/prediction-client.ts (file itu server-only, jadi aturannya disalin).
      const features = {
        average_score: scores.length ? Math.round((scores.reduce((a, b) => a + b, 0) / scores.length) * 10) / 10 : null,
        submission_rate: Math.round((sent / courseAssignments.length) * 100) / 100,
        material_completion_rate: Math.round((done / courseMaterials.length) * 100) / 100,
      };
      const parts: [number | null, number][] = [[features.average_score === null ? null : features.average_score / 100, 0.5], [features.submission_rate, 0.3], [features.material_completion_rate, 0.2]];
      const known = parts.filter((part): part is [number, number] => part[0] !== null);
      const score = Math.round((known.reduce((s, [v, w]) => s + v * w, 0) / known.reduce((s, [, w]) => s + w, 0)) * 100) / 100;
      const label = score >= 0.75 ? "LULUS" : score >= 0.5 ? "DIPERTIMBANGKAN" : "TIDAK_LULUS";
      const predictionId = `sim-pred-${course.id}-${user.id}`;
      predictions.push({ id: predictionId, courseId: course.id, studentId: user.id, requestedById: course.teacherId, label, score, modelVersion: "tiruan-aturan-v0", features, createdAt: daysAgo(between(2, 6)) });
      // Dua pertiga sudah diputuskan pengajar; sekitar 1 dari 6 keputusan berbeda dari prediksi.
      if (rand() < 0.67) {
        const status = rand() < 0.83 ? label : pick(labels.filter((x) => x !== label));
        evaluations.push({ id: `sim-eval-${course.id}-${user.id}`, courseId: course.id, studentId: user.id, teacherId: course.teacherId, status, reason: pick(reasons[status]), predictionId, createdAt: daysAgo(between(0, 1)) });
      }
      if (label !== "LULUS" && rand() < 0.5) {
        followUps.push({ id: `sim-fu-${course.id}-${user.id}`, courseId: course.id, studentId: user.id, teacherId: course.teacherId,
          note: pick(["Hubungi peserta untuk jadwal remedial.", "Ingatkan latihan yang belum dikumpulkan.", "Minta peserta menyelesaikan materi tertinggal."]),
          status: rand() < 0.4 ? "DONE" : "OPEN", createdAt: daysAgo(between(1, 5)) });
      }
    }
  });

  await db.enrollment.createMany({ data: enrollments, skipDuplicates: true });
  await db.submission.createMany({ data: submissions, skipDuplicates: true });
  await db.materialCompletion.createMany({ data: completions, skipDuplicates: true });
  await db.prediction.createMany({ data: predictions, skipDuplicates: true });
  await db.evaluation.createMany({ data: evaluations, skipDuplicates: true });
  await db.followUp.createMany({ data: followUps, skipDuplicates: true });
  console.log(`Simulasi: ${users.length} peserta, ${enrollments.length} penempatan, ${submissions.length} jawaban, ${predictions.length} prediksi.`);
}

seed().catch((error) => {
  console.error(error);
  process.exitCode = 1;
}).finally(() => db.$disconnect());
