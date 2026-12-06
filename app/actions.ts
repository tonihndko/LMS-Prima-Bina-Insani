"use server";

import { APIError } from "better-auth/api";
import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { z } from "zod";
import { Prisma } from "@/generated/prisma/client";
import { attachmentRows, readUploads } from "@/lib/attachments";
import { getTeachingCourse, requireUser } from "@/lib/access";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { demoAccounts } from "@/lib/demo";
import { MAX_FILES } from "@/lib/file-policy";
import { assignmentPath, coursePath, parseJakartaInput } from "@/lib/presentation";

type FormState = { error?: string };

const loginSchema = z.object({
  email: z.string().trim().toLowerCase().pipe(z.email()),
  password: z.string().min(1).max(128),
});

export async function login(_state: FormState, form: FormData): Promise<FormState> {
  const fields = loginSchema.safeParse({ email: form.get("email"), password: form.get("password") });
  if (!fields.success) return { error: "Isi email dan kata sandi yang valid." };

  try {
    await auth.api.signInEmail({ body: fields.data, headers: await headers() });
  } catch (error) {
    if (error instanceof APIError) {
      if (error.body?.code === "ACCOUNT_INACTIVE") return { error: "Akun nonaktif. Hubungi admin." };
      return { error: error.status === "TOO_MANY_REQUESTS"
        ? "Terlalu banyak percobaan. Tunggu sebentar lalu coba lagi."
        : "Email atau kata sandi tidak sesuai." };
    }
    throw error;
  }
  redirect("/");
}

// Login cepat untuk pengujian lokal. Di luar `next dev` aksi ini selalu menolak, meski dipanggil langsung.
export async function quickLogin(form: FormData) {
  if (process.env.NODE_ENV !== "development") notFound();
  const role = form.get("role");
  const email = role === "admin" || role === "teacher" || role === "student" ? demoAccounts[role] : null;
  if (!email) notFound();
  await auth.api.signInEmail({ body: { email, password: demoAccounts.password }, headers: await headers() });
  redirect("/");
}

export async function logout() {
  await auth.api.signOut({ headers: await headers() });
  redirect("/masuk");
}

const assignmentSchema = z.object({
  title: z.string().trim().min(1).max(120),
  instructions: z.string().trim().min(1).max(4000),
  chapter: z.string().trim().max(80).transform((value) => value || null),
  // Kosong berarti tanpa tenggat.
  dueAt: z.string().trim().transform((value, ctx) => {
    if (!value) return null;
    const date = parseJakartaInput(value);
    if (!date) {
      ctx.addIssue({ code: "custom", message: "invalid" });
      return z.NEVER;
    }
    return date;
  }),
});

function readAssignment(form: FormData) {
  return assignmentSchema.safeParse({
    title: form.get("title"),
    instructions: form.get("instructions"),
    chapter: form.get("chapter") ?? "",
    dueAt: form.get("dueAt") ?? "",
  });
}

const assignmentError = "Isi judul (maks. 120 karakter), instruksi (maks. 4.000 karakter), dan tenggat yang valid bila diisi.";

export async function createAssignment(courseId: string, _state: FormState, form: FormData): Promise<FormState> {
  const user = await requireUser();
  await getTeachingCourse(courseId, user);

  const fields = readAssignment(form);
  if (!fields.success) return { error: assignmentError };
  const { files, error } = readUploads(form);
  if (error) return { error };

  const assignment = await db.assignment.create({
    data: { courseId, ...fields.data, files: { create: await attachmentRows(files) } },
  });
  revalidatePath(coursePath(courseId));
  revalidatePath(coursePath(courseId) + "/latihan");
  redirect(assignmentPath(courseId, assignment.id) + "?ok=assignment");
}

export async function updateAssignment(courseId: string, assignmentId: string, _state: FormState, form: FormData): Promise<FormState> {
  const user = await requireUser();
  await getTeachingCourse(courseId, user);

  const fields = readAssignment(form);
  if (!fields.success) return { error: assignmentError };
  const assignment = await db.assignment.findFirst({
    where: { id: assignmentId, courseId },
    select: { id: true, files: { select: { id: true } } },
  });
  if (!assignment) notFound();
  const { files, error } = readUploads(form);
  if (error) return { error };

  // Hanya berkas milik latihan ini yang dapat dihapus, apa pun ID yang dikirim form.
  const removeIds = assignment.files.map(({ id }) => id).filter((id) => form.getAll("removeFiles").includes(id));
  if (assignment.files.length - removeIds.length + files.length > MAX_FILES) {
    return { error: "Latihan maksimal memiliki " + MAX_FILES + " berkas. Hapus berkas lama terlebih dahulu." };
  }

  // ponytail: instruksi lama tidak diversikan; tambah riwayat versi bila penilaian perlu ditelusuri.
  await db.assignment.update({
    where: { id: assignment.id },
    data: { ...fields.data, files: { deleteMany: { id: { in: removeIds } }, create: await attachmentRows(files) } },
  });
  const path = assignmentPath(courseId, assignmentId);
  revalidatePath(coursePath(courseId));
  revalidatePath(coursePath(courseId) + "/latihan");
  revalidatePath(path);
  redirect(path + "?ok=assignment-updated");
}

export async function deleteAssignment(courseId: string, assignmentId: string, _state: FormState, form: FormData): Promise<FormState> {
  const user = await requireUser();
  await getTeachingCourse(courseId, user);
  if (form.get("confirm") !== "yes") return { error: "Centang konfirmasi untuk menghapus latihan." };

  // Latihan yang sudah punya jawaban tidak dihapus agar nilai peserta tidak ikut hilang.
  // Syarat "tanpa jawaban" ada di klausa WHERE, jadi jawaban yang masuk bersamaan tidak ikut terhapus.
  const result = await db.assignment.deleteMany({ where: { id: assignmentId, courseId, submissions: { none: {} } } });
  if (!result.count) {
    const exists = await db.assignment.findFirst({ where: { id: assignmentId, courseId }, select: { id: true } });
    if (!exists) notFound();
    return { error: "Latihan ini sudah memiliki jawaban peserta, jadi tidak dapat dihapus agar nilai tidak hilang." };
  }
  revalidatePath(coursePath(courseId));
  revalidatePath(coursePath(courseId) + "/latihan");
  redirect(coursePath(courseId) + "/latihan?ok=assignment-deleted");
}

const followUpSchema = z.object({
  note: z.string().trim().min(1).max(2000),
});

function studentPath(courseId: string, studentId: string) {
  return coursePath(courseId) + "/peserta/" + studentId;
}

export async function createFollowUp(courseId: string, studentId: string, _state: FormState, form: FormData): Promise<FormState> {
  const user = await requireUser();
  await getTeachingCourse(courseId, user);
  const enrolled = await db.enrollment.findUnique({ where: { courseId_studentId: { courseId, studentId } }, select: { studentId: true } });
  if (!enrolled) notFound();

  const fields = followUpSchema.safeParse({ note: form.get("note") });
  if (!fields.success) return { error: "Isi catatan tindak lanjut (maks. 2.000 karakter)." };

  await db.followUp.create({ data: { courseId, studentId, teacherId: user.id, note: fields.data.note } });
  revalidatePath(studentPath(courseId, studentId));
  revalidatePath(coursePath(courseId));
  redirect(studentPath(courseId, studentId) + "?ok=followup");
}

export async function setFollowUpStatus(courseId: string, studentId: string, followUpId: string, status: "OPEN" | "DONE") {
  const user = await requireUser();
  await getTeachingCourse(courseId, user);
  const result = await db.followUp.updateMany({ where: { id: followUpId, courseId, studentId }, data: { status } });
  if (!result.count) notFound();
  revalidatePath(studentPath(courseId, studentId));
  revalidatePath(coursePath(courseId));
  redirect(studentPath(courseId, studentId) + "?ok=followup-" + status.toLowerCase());
}

const answerSchema = z.string().trim().max(5000);

export async function submitAnswer(courseId: string, assignmentId: string, _state: FormState, form: FormData): Promise<FormState> {
  const user = await requireUser();
  if (user.role !== "STUDENT") notFound();
  const assignment = await db.assignment.findFirst({
    where: {
      id: assignmentId,
      courseId,
      course: { teacherId: { not: user.id }, enrollments: { some: { studentId: user.id } } },
    },
    select: { id: true },
  });
  if (!assignment) notFound();

  const answer = answerSchema.safeParse(form.get("answer") ?? "");
  if (!answer.success) return { error: "Jawaban teks maksimal 5.000 karakter." };
  const { files, error } = readUploads(form);
  if (error) return { error };
  if (!answer.data && !files.length) return { error: "Isi jawaban teks atau lampirkan berkas." };

  try {
    await db.submission.create({
      data: {
        assignmentId: assignment.id,
        studentId: user.id,
        answer: answer.data,
        files: { create: await attachmentRows(files) },
      },
    });
  } catch (error) {
    // Unique (assignmentId, studentId): satu pengumpulan per latihan, misalnya dari tab lama.
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      return { error: "Jawaban untuk latihan ini sudah dikumpulkan. Muat ulang halaman untuk melihatnya." };
    }
    throw error;
  }
  const path = assignmentPath(courseId, assignment.id);
  revalidatePath(coursePath(courseId));
  revalidatePath(coursePath(courseId) + "/latihan");
  revalidatePath(path);
  redirect(path + "?ok=submitted");
}

const gradeSchema = z.object({
  score: z.string().regex(/^\d{1,3}$/).transform(Number).pipe(z.number().int().min(0).max(100)),
  feedback: z.string().trim().min(1).max(2000),
});

export async function gradeSubmission(courseId: string, assignmentId: string, submissionId: string, _state: FormState, form: FormData): Promise<FormState> {
  const user = await requireUser();
  if (user.role !== "TEACHER") notFound();
  const submission = await db.submission.findFirst({
    where: { id: submissionId, assignmentId, assignment: { courseId, course: { teacherId: user.id } } },
    select: { id: true },
  });
  if (!submission) notFound();

  const fields = gradeSchema.safeParse({
    score: form.get("score"),
    feedback: form.get("feedback"),
  });
  if (!fields.success) return { error: "Masukkan nilai bulat 0–100 dan umpan balik (maks. 2.000 karakter)." };

  await db.submission.update({ where: { id: submission.id }, data: fields.data });
  const path = assignmentPath(courseId, assignmentId);
  revalidatePath(coursePath(courseId));
  revalidatePath(coursePath(courseId) + "/latihan");
  revalidatePath(path);
  redirect(path + "?ok=graded");
}
