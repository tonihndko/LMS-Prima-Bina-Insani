import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { confirmEvaluation } from "@/lib/evaluation";
import { createReportDraft, draftReport, NotEligible, saveReport, studentGraduation, TEMPLATE_SOURCE } from "@/lib/report";
import type { ReportInput } from "@/lib/report-prompt";
import { db, resetDatabase, seedTwoClasses } from "./helpers";

const input: ReportInput = {
  studentName: "Budi", courseTitle: "Kelas A", teacherName: "Bu Sari", decisionReason: "Tugas akhir baik.",
  averageScore: 88, submitted: 2, assignmentCount: 2, materialsDone: 1, materialCount: 1,
  scores: [{ title: "L1", score: 80 }, { title: "L2", score: 96 }],
};
const respond = (status: number, body: unknown) => (async () => new Response(JSON.stringify(body), { status })) as unknown as typeof fetch;
const fakeDraft = async () => ({ content: "Selamat, Budi.", source: "gemini:uji" });

describe("draf laporan", () => {
  it("tanpa GEMINI_API_KEY memakai templat", async () => {
    const draft = await draftReport(input, {});
    expect(draft.source).toBe(TEMPLATE_SOURCE);
    expect(draft.content).toContain("Budi");
    expect(draft.content).toContain("L2");
  });

  it("memakai teks Gemini bila berhasil", async () => {
    const ok = respond(200, { candidates: [{ finishReason: "STOP", content: { parts: [{ text: " Selamat! " }] } }] });
    expect(await draftReport(input, { GEMINI_API_KEY: "k", GEMINI_MODEL: "m" }, ok)).toEqual({ content: "Selamat!", source: "gemini:m" });
  });

  it("Gemini gagal, kosong, atau terpotong: jatuh ke templat", async () => {
    const cut = respond(200, { candidates: [{ finishReason: "MAX_TOKENS", content: { parts: [{ text: "Selamat, Anda" }] } }] });
    for (const fetchImpl of [respond(500, {}), respond(200, { candidates: [] }), cut]) {
      expect((await draftReport(input, { GEMINI_API_KEY: "k" }, fetchImpl)).source).toBe(TEMPLATE_SOURCE);
    }
  });
});

describe("alur laporan", () => {
  let seed: Awaited<ReturnType<typeof seedTwoClasses>>;
  beforeEach(async () => {
    await resetDatabase();
    seed = await seedTwoClasses();
  });
  afterAll(() => db.$disconnect());

  it("hanya untuk keputusan Lulus, bukan prediksi", async () => {
    const { sari, budi, classA } = seed;
    await expect(createReportDraft(db, sari, classA.id, budi.id, fakeDraft)).rejects.toBeInstanceOf(NotEligible);
    await confirmEvaluation(db, sari, classA.id, budi.id, { status: "DIPERTIMBANGKAN", reason: "x" });
    await expect(createReportDraft(db, sari, classA.id, budi.id, fakeDraft)).rejects.toBeInstanceOf(NotEligible);
    expect(await db.report.count()).toBe(0);
  });

  it("draf tidak terlihat peserta sampai terbit; suntingan setelah terbit jadi versi baru", async () => {
    const { sari, budi, classA } = seed;
    await confirmEvaluation(db, sari, classA.id, budi.id, { status: "LULUS", reason: "Bagus" });
    const draft = await createReportDraft(db, sari, classA.id, budi.id, fakeDraft);
    expect((await studentGraduation(db, classA.id, budi.id)).report).toBeNull();

    await saveReport(db, sari, classA.id, budi.id, draft.id, "Versi 1", true);
    expect((await studentGraduation(db, classA.id, budi.id)).report?.content).toBe("Versi 1");

    await saveReport(db, sari, classA.id, budi.id, draft.id, "Versi 2", false);
    expect((await studentGraduation(db, classA.id, budi.id)).report?.content).toBe("Versi 1");
    expect(await db.report.count()).toBe(2);
  });

  it("keputusan berubah dari Lulus: laporan disembunyikan dan tidak bisa diterbitkan", async () => {
    const { sari, budi, classA } = seed;
    await confirmEvaluation(db, sari, classA.id, budi.id, { status: "LULUS", reason: "Bagus" });
    const draft = await createReportDraft(db, sari, classA.id, budi.id, fakeDraft);
    await saveReport(db, sari, classA.id, budi.id, draft.id, "Versi 1", true);
    await confirmEvaluation(db, sari, classA.id, budi.id, { status: "TIDAK_LULUS", reason: "Ralat" });

    expect(await studentGraduation(db, classA.id, budi.id)).toMatchObject({ status: "TIDAK_LULUS", report: null });
    await expect(saveReport(db, sari, classA.id, budi.id, draft.id, "Versi 2", true)).rejects.toBeInstanceOf(NotEligible);
  });
});
