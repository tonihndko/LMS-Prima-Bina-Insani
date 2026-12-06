import "server-only";
import type { PrismaClient } from "@/generated/prisma/client";
import { AccessDenied, assertTeachesStudent, type Actor } from "./evaluation";
import { buildReportPrompt, templateReport, type ReportInput } from "./report-prompt";

export class NotEligible extends Error {}

const GEMINI_TIMEOUT_MS = 20_000;
export const TEMPLATE_SOURCE = "templat";

type Draft = { content: string; source: string };

// Gemini lewat REST. Gagal apa pun (tanpa kunci, HTTP error, waktu habis, respons kosong) → templat.
export async function draftReport(
  input: ReportInput,
  env: Record<string, string | undefined> = process.env,
  fetchImpl: typeof fetch = fetch,
): Promise<Draft> {
  const key = env.GEMINI_API_KEY?.trim();
  const model = env.GEMINI_MODEL?.trim() || "gemini-3.5-flash";
  if (key) {
    try {
      const response = await fetchImpl(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-goog-api-key": key },
        body: JSON.stringify({
          contents: [{ role: "user", parts: [{ text: buildReportPrompt(input) }] }],
          // Model 3.x "berpikir" dulu dan token pikirannya ikut dihitung; level rendah cukup untuk laporan singkat.
          generationConfig: { temperature: 0.4, maxOutputTokens: 4096, thinkingConfig: { thinkingLevel: "low" } },
        }),
        signal: AbortSignal.timeout(GEMINI_TIMEOUT_MS),
        cache: "no-store",
      });
      if (!response.ok) throw new Error("HTTP " + response.status);
      const body = await response.json() as { candidates?: { finishReason?: string; content?: { parts?: { text?: string }[] } }[] };
      const candidate = body.candidates?.[0];
      // Teks yang terpotong (mis. MAX_TOKENS) tidak dipakai.
      if (candidate?.finishReason !== "STOP") throw new Error("Selesai tidak normal: " + candidate?.finishReason);
      const text = candidate.content?.parts?.map((part) => part.text ?? "").join("").trim();
      if (text) return { content: text.slice(0, 8000), source: "gemini:" + model };
      throw new Error("Respons kosong");
    } catch (error) {
      console.warn("Gemini gagal, memakai templat:", error instanceof Error ? error.message : error);
    }
  }
  return { content: templateReport(input), source: TEMPLATE_SOURCE };
}

async function latestEvaluation(db: PrismaClient, courseId: string, studentId: string) {
  return db.evaluation.findFirst({
    where: { courseId, studentId },
    orderBy: { createdAt: "desc" },
    select: { id: true, status: true, reason: true, createdAt: true },
  });
}

async function collectReportInput(db: PrismaClient, courseId: string, studentId: string, reason: string): Promise<ReportInput> {
  const [course, student, assignments, materialCount, materialsDone] = await Promise.all([
    db.course.findUniqueOrThrow({ where: { id: courseId }, select: { title: true, teacher: { select: { name: true } } } }),
    db.user.findUniqueOrThrow({ where: { id: studentId }, select: { name: true } }),
    db.assignment.findMany({
      where: { courseId },
      orderBy: [{ createdAt: "asc" }, { id: "asc" }],
      select: { title: true, submissions: { where: { studentId }, select: { score: true } } },
    }),
    db.material.count({ where: { courseId } }),
    db.materialCompletion.count({ where: { studentId, material: { courseId } } }),
  ]);
  const scores = assignments.flatMap(({ title, submissions }) =>
    submissions[0]?.score != null ? [{ title, score: submissions[0].score }] : []);
  return {
    studentName: student.name,
    courseTitle: course.title,
    teacherName: course.teacher.name,
    decisionReason: reason,
    averageScore: scores.length ? Math.round(scores.reduce((sum, { score }) => sum + score, 0) / scores.length) : null,
    submitted: assignments.filter(({ submissions }) => submissions.length).length,
    assignmentCount: assignments.length,
    materialsDone,
    materialCount,
    scores,
  };
}

// Draf baru hanya untuk peserta yang keputusan pengajar terbarunya Lulus (bukan hasil prediksi).
export async function createReportDraft(db: PrismaClient, actor: Actor, courseId: string, studentId: string, draftFn = draftReport) {
  await assertTeachesStudent(db, actor, courseId, studentId);
  const evaluation = await latestEvaluation(db, courseId, studentId);
  if (evaluation?.status !== "LULUS") throw new NotEligible();
  const draft = await draftFn(await collectReportInput(db, courseId, studentId, evaluation.reason));
  return db.report.create({
    data: { courseId, studentId, authorId: actor.id, evaluationId: evaluation.id, ...draft },
  });
}

// Simpan suntingan; publish = terbitkan untuk peserta.
// Draf diubah di tempat. Laporan yang sudah terbit tidak diubah: suntingan menjadi baris baru.
export async function saveReport(
  db: PrismaClient, actor: Actor, courseId: string, studentId: string, reportId: string,
  content: string, publish: boolean,
) {
  await assertTeachesStudent(db, actor, courseId, studentId);
  const report = await db.report.findFirst({ where: { id: reportId, courseId, studentId } });
  if (!report) throw new AccessDenied();
  if (publish) {
    const evaluation = await latestEvaluation(db, courseId, studentId);
    if (evaluation?.status !== "LULUS") throw new NotEligible();
  }
  const state = publish ? { status: "PUBLISHED" as const, publishedAt: new Date() } : {};
  if (report.status === "DRAFT") {
    return db.report.update({ where: { id: report.id }, data: { content, authorId: actor.id, ...state } });
  }
  return db.report.create({
    data: { courseId, studentId, authorId: actor.id, evaluationId: report.evaluationId, source: report.source, content, ...state },
  });
}

// Yang dilihat peserta: keputusan pengajar terbaru, dan laporan terbit terbaru hanya bila keputusan itu Lulus.
export async function studentGraduation(db: PrismaClient, courseId: string, studentId: string) {
  const evaluation = await latestEvaluation(db, courseId, studentId);
  const report = evaluation?.status === "LULUS"
    ? await db.report.findFirst({
        where: { courseId, studentId, status: "PUBLISHED" },
        orderBy: { publishedAt: "desc" },
        select: { content: true, publishedAt: true, author: { select: { name: true } } },
      })
    : null;
  return { status: evaluation?.status ?? null, decidedAt: evaluation?.createdAt ?? null, report };
}
