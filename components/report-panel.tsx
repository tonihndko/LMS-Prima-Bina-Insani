import { generateReport, saveReportAction } from "@/app/prediction-actions";
import { ActionForm } from "@/components/action-form";
import type { ReportStatus } from "@/generated/prisma/enums";
import { displayDate } from "@/lib/presentation";

type Report = {
  id: string; content: string; source: string; status: ReportStatus;
  publishedAt: Date | null; updatedAt: Date; author: { name: string };
};

const sourceLabel = (source: string) => source.startsWith("gemini:") ? "Draf awal dari Gemini (" + source.slice(7) + ")" : "Draf awal dari templat (Gemini tidak tersedia)";
const ReportBadge = ({ status }: { status: ReportStatus }) =>
  <span className={"status " + (status === "PUBLISHED" ? "status-done" : "status-waiting")}>{status === "PUBLISHED" ? "Terbit" : "Draf"}</span>;

// Laporan kelulusan di halaman peserta (pengajar). Hanya aktif bila keputusan terbaru Lulus.
export function ReportPanel({ courseId, studentId, passed, reports }: {
  courseId: string; studentId: string; passed: boolean; reports: Report[];
}) {
  const current = reports[0];
  const published = reports.find((report) => report.status === "PUBLISHED");
  return (
    <section className="section" aria-labelledby="laporan" id="laporan">
      <div className="section-heading"><p className="eyebrow accent">Kelulusan</p><h2 id="laporan">Laporan kelulusan</h2></div>
      {!passed ? (
        <div className="panel text-panel">
          <p className="muted">Laporan hanya dibuat untuk peserta dengan keputusan pengajar <strong>Lulus</strong>.</p>
          {published && <p className="note-box" role="note">Keputusan terbaru bukan Lulus, jadi laporan yang pernah terbit disembunyikan dari peserta.</p>}
        </div>
      ) : !current ? (
        <div className="panel text-panel">
          <p className="muted">Belum ada draf laporan. Draf dibuat dengan Gemini dari nilai, progres, dan alasan keputusan Anda.</p>
          <ActionForm action={generateReport.bind(null, courseId, studentId)} label="Buat draf laporan">{null}</ActionForm>
        </div>
      ) : (
        <div className="panel form-panel">
          <div className="report-head">
            <ReportBadge status={current.status} />
            <p className="muted">
              {sourceLabel(current.source)} · {current.status === "PUBLISHED" && current.publishedAt
                ? "terbit " + displayDate(current.publishedAt) : "disunting " + displayDate(current.updatedAt)} · {current.author.name}
            </p>
          </div>
          {current.status === "DRAFT" && published && (
            <p className="note-box" role="note">Peserta masih melihat versi terbit {displayDate(published.publishedAt!)} sampai draf ini diterbitkan.</p>
          )}
          <ActionForm key={current.id + current.updatedAt.getTime()} action={saveReportAction.bind(null, courseId, studentId, current.id)}
            label={current.status === "PUBLISHED" ? "Terbitkan perubahan" : "Terbitkan"}
            extra={<button className="button secondary" type="submit" name="intent" value="draft">Simpan draf</button>}>
            <label htmlFor="content">Isi laporan
              <textarea id="content" name="content" rows={12} maxLength={8000} required defaultValue={current.content} />
            </label>
          </ActionForm>
          <details className="report-regen">
            <summary>Buat ulang draf dari awal</summary>
            <p className="muted">Membuat draf baru dari data terkini. Versi lama tetap ada di riwayat.</p>
            <ActionForm action={generateReport.bind(null, courseId, studentId)} label="Buat ulang draf">{null}</ActionForm>
          </details>
        </div>
      )}
      {reports.length > 1 && (
        <details className="panel list-panel history">
          <summary>Riwayat laporan ({reports.length})</summary>
          {reports.map((report) => (
            <article className="task-row" key={report.id}>
              <div className="task-main">
                <p className="prose clamp">{report.content}</p>
                <p>{report.author.name} · {report.publishedAt ? "terbit " + displayDate(report.publishedAt) : "disunting " + displayDate(report.updatedAt)}</p>
              </div>
              <ReportBadge status={report.status} />
            </article>
          ))}
        </details>
      )}
    </section>
  );
}
