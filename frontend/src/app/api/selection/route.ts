import nodemailer from "nodemailer";

import { buildEmail } from "./emailTemplate";

const MAX_PDF_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB

async function validateAndReadPdf(file: FormDataEntryValue | null): Promise<Buffer | null> {
  if (!(file instanceof File)) return null;
  if (file.size === 0 || file.size > MAX_PDF_SIZE_BYTES) return null;
  if (file.type && file.type !== "application/pdf") return null;

  const buffer = Buffer.from(await file.arrayBuffer());
  // Check PDF magic bytes (%PDF-)
  if (buffer.subarray(0, 5).toString("ascii") !== "%PDF-") {
    return null;
  }
  return buffer;
}

export async function POST(request: Request) {
  try {
    const formData = await request.formData();

    const rawName = formData.get("name");
    const cv = formData.get("cv");
    const matricula = formData.get("matricula");
    const historico = formData.get("historico");

    if (typeof rawName !== "string" || !rawName.trim() || rawName.length > 200) {
      return new Response(null, { status: 400 });
    }

    const name = rawName.replace(/[\r\n/\\]/g, " ").trim();

    const [cvBuffer, matriculaBuffer, historicoBuffer] = await Promise.all([
      validateAndReadPdf(cv),
      validateAndReadPdf(matricula),
      validateAndReadPdf(historico),
    ]);

    if (!(cvBuffer && matriculaBuffer && historicoBuffer)) {
      return new Response(null, { status: 400 });
    }

    const transporter = nodemailer.createTransport({
      host: "smtp.gmail.com",
      port: 587,
      secure: false,
      auth: {
        user: process.env.NEXT_EMAIL_USER,
        pass: process.env.NEXT_EMAIL_PASSWORD,
      },
    });

    const rawCpf = formData.get("cpf");
    const cpf = typeof rawCpf === "string" ? rawCpf.slice(0, 20) : "";

    await transporter.sendMail({
      from: process.env.NEXT_EMAIL_USER,
      to: process.env.NEXT_EMAIL_USER,
      subject: `Formulário de Seleção - ${name}`,
      html: buildEmail({ name, cpf }),
      attachments: [
        {
          filename: `Currículo - ${name}.pdf`,
          content: cvBuffer,
          contentType: "application/pdf",
        },
        {
          filename: `Matrícula - ${name}.pdf`,
          content: matriculaBuffer,
          contentType: "application/pdf",
        },
        {
          filename: `Histórico - ${name}.pdf`,
          content: historicoBuffer,
          contentType: "application/pdf",
        },
      ],
    });
    return new Response(null, { status: 200 });
  } catch (err) {
    console.log(err);
    return new Response(null, { status: 500 });
  }
}
